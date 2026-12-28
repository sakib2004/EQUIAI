-- EquiAI migration 010: expose Model 1 scores to the Admin and notify authors on scope decline.
-- Safe to re-run. No existing prediction or request rows are modified.

create or replace function public.review_scope(p_request uuid, p_pass boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  nm text := public.my_name();
  r public.requests;
begin
  if public.my_role() <> 'admin' then
    raise exception 'Only Admin can review scope';
  end if;

  if p_pass then
    perform public.admin_pass_policy(p_request);
    return;
  end if;

  select * into r
  from public.requests
  where id = p_request
  for update;

  if not found then
    raise exception 'Request not found';
  end if;

  -- In routing mode, an AI-confirmed Policy request cannot be declined here.
  if r.ai_status = 'ok'
     and r.ai_route = 'policy'
     and (select ai_routing_enabled from public.governance_settings where id = 1) then
    raise exception 'An AI-confirmed Policy request cannot be declined at this stage; raise a flag instead';
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Give a reason for declining';
  end if;

  update public.requests
  set status = 'declined',
      declined_stage = 'scope',
      decline_reason = trim(p_reason),
      declined_by_name = nm,
      declined_at = now()
  where id = p_request
    and status = 'scope_review';

  if not found then
    raise exception 'Request is not awaiting scope review';
  end if;

  perform public.log_event(
    p_request,
    'scope_declined',
    jsonb_build_object('by', nm, 'reason', trim(p_reason))
  );

  -- Create an in-app notice for the request author.
  perform public._notify(
    p_request,
    r.initiator_id,
    'scope_declined',
    'The System Admin declined your request: ' || trim(p_reason)
  );
end;
$$;

-- Keep the existing authenticated/service-role access policy for this RPC.
revoke all on function public.review_scope(uuid, boolean, text) from public, anon;
grant execute on function public.review_scope(uuid, boolean, text) to authenticated, service_role;

create or replace function public.ai_get_prediction(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r public.requests;
  p public.model_predictions;
  mine boolean;
  sug public.rl_interactions;
  tra public.rl_interactions;
  res jsonb;
  notice text;
begin
  if not public.can_see_prediction(p_request) then
    raise exception 'Request not found';
  end if;

  select * into r from public.requests where id = p_request;
  select * into p from public.model_predictions where id = r.current_prediction_id;
  mine := r.initiator_id = auth.uid();

  select notes into notice
  from public.model_versions
  where id = p.model_version_id;

  res := jsonb_build_object(
    'request_status', r.status,
    'ai_status', r.ai_status,
    'ai_route', r.ai_route,
    'text_edited_by_admin', r.text_edited_by_admin,
    'pilot_notice', notice,
    'non_policy_reason', case when mine or public.my_role() = 'admin' then r.non_policy_reason end
  );

  if p.id is not null then
    res := res || jsonb_build_object(
      'prediction',
      jsonb_build_object(
        'id', p.id,
        'class', p.m1_class,
        'probabilities', coalesce(p.m1_probabilities, '{}'::jsonb),
        'route_reason', p.route_reason,
        'advisory', p.advisory,
        'category', p.m2_category,
        'category_top3', p.m2_top3,
        'no_match', p.m3_no_match,
        'provisions', p.m3_provisions,
        'truncated', p.truncated,
        'explanation', p.explanation,
        'created_at', p.created_at
      )
    );
  end if;

  if mine then
    select * into sug
    from public.rl_interactions
    where request_id = p_request and component = 'suggestion';

    select * into tra
    from public.rl_interactions
    where request_id = p_request and component = 'transparency';

    res := res || jsonb_build_object(
      'author',
      jsonb_build_object(
        'suggestion',
        case when sug.id is null then null else jsonb_build_object(
          'tag_id', sug.action_id,
          'tag_name', (select tag_name from public.tag_vocabulary where tag_id = sug.action_id),
          'eligible_arms', sug.eligible_arms,
          'response', sug.author_response
        ) end,
        'transparency',
        case when tra.id is null then null else jsonb_build_object(
          'depth', tra.action_id,
          'response', tra.author_response
        ) end
      )
    );
  end if;

  return res;
end;
$$;

-- Preserve the existing function grants.
revoke all on function public.ai_get_prediction(uuid) from public, anon;
grant execute on function public.ai_get_prediction(uuid) to authenticated, service_role;
