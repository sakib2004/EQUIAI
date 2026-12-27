// End-to-end scenario run with the app's OWN client modules (src/lib/api.ts and src/lib/ai.ts).
import { api } from '../../frontend/src/lib/api';
import { ai, analyzeEquiAI } from '../../frontend/src/lib/ai';
import { setToken } from './supabase_for_tests';

const T = JSON.parse(process.env.E2E_TOKENS!); const P = process.env.E2E_POLICY!; const EX = JSON.parse(process.env.E2E_EXAMPLES!);
const results: { name: string; ok: boolean; detail?: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => { results.push({ name, ok: !!ok, detail: ok ? '' : detail }); };
const as = (who: string) => setToken(T[who]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<X>(fn: () => Promise<X>, ok: (x: X) => boolean, ms = 60000): Promise<X> {
  const t0 = Date.now(); let last: X;
  for (;;) { last = await fn(); if (ok(last)) return last; if (Date.now() - t0 > ms) return last; await sleep(700); }
}
const fails = async (fn: () => Promise<unknown>) => { try { await fn(); return ''; } catch (e) { return e instanceof Error ? e.message : String(e); } };
const mk = (who: string, ex: { title: string; description: string }, tags = ['cost']) => { as(who);
  return api.createRequest({ policy: P, title: ex.title, description: ex.description, proposed: 'Proposed wording.', question: 'Should this change be made?', stance: 'yes', tags, reasoning: 'Because it matters.' }) as Promise<string>; };

async function main() {
  /* ------------------------------------------------ shadow mode: the original screens keep working */
  as('admin'); const info = await ai.publicInfo();
  check('public info: shadow mode, pilot model', info.ai_enabled && !info.ai_routing_enabled && info.model_version === 'v1.0-pilot', JSON.stringify(info));
  const a1 = await mk('s1', EX.Policy);
  let r = await api.request(a1);
  check('shadow: new request keeps the original status (scope_review) while AI is pending', r.status === 'scope_review' && r.ai_status === 'pending', `${r.status}/${r.ai_status}`);
  as('s1'); const v1 = await until(() => ai.request(a1), (x) => x.ai_status === 'ok');
  check('shadow: AI result attached to the request (Policy, category, provisions, explanation)', v1.prediction?.class === 'Policy' && !!v1.prediction.category && (v1.prediction.provisions || []).length > 0 && !!v1.prediction.explanation?.model1.toward.length, JSON.stringify(v1).slice(0, 300));
  check('shadow: explanation is labelled as a proxy', /proxy/i.test(v1.prediction?.explanation?.model1.disclaimer || ''));
  check('shadow: no bandit decisions are made (no tag suggestion)', v1.author?.suggestion == null);
  r = await api.request(a1); check('shadow: status unchanged after AI', r.status === 'scope_review' && r.ai_route === 'policy', `${r.status}/${r.ai_route}`);
  as('admin'); await api.passScope(a1); r = await api.request(a1); check('shadow: Admin opens voting with the original action', r.status === 'voting', r.status);
  const a2 = await mk('s1', EX.Policy); as('s1'); await until(() => ai.request(a2), (x) => x.ai_status === 'ok');
  as('admin'); await api.reviewScope(a2, false, 'Out of scope for this pilot.'); r = await api.request(a2);
  check('shadow: Admin can still decline an AI-classified Policy request', r.status === 'declined', r.status);
  for (const [k, route] of [['Non-policy', 'non_policy'], ['Ambiguous', 'ambiguous']] as const) {
    const id = await mk('s2', (EX as any)[k]); as('s2'); await until(() => ai.request(id), (x) => x.ai_status === 'ok'); r = await api.request(id);
    check(`shadow: ${k} request is NOT rerouted (status stays scope_review, route ${route})`, r.status === 'scope_review' && r.ai_route === route, `${r.status}/${r.ai_route}`);
  }

  /* ------------------------------------------------ routing mode */
  as('s2'); check('routing: a student cannot change the AI mode', /System Admin/.test(await fails(() => ai.setMode(true, true))));
  as('admin'); await ai.setMode(true, true); const st = await ai.settings(); check('routing: Admin switched on', st.ai_routing_enabled === true, JSON.stringify(st));

  const b1 = await mk('s1', EX.Policy);
  r = await api.request(b1); check('routing: new request waits in ai_pending', r.status === 'ai_pending', r.status);
  as('s2'); check('routing: other people cannot see a request the AI is still deciding', (await fails(() => api.request(b1))) !== '');
  as('s1'); const vb = await until(() => ai.request(b1), (x) => x.ai_status === 'ok');
  r = await api.request(b1); check('routing: Policy goes to policy review', r.status === 'scope_review' && r.ai_route === 'policy', `${r.status}/${r.ai_route}`);
  const sug = vb.author?.suggestion; const depth = vb.author?.transparency?.depth;
  check('routing: author gets a tag suggestion and an explanation depth', !!sug?.tag_id && !!sug?.tag_name && ['none', 'top1', 'top3', 'top5'].includes(depth || ''), JSON.stringify(vb.author));
  check('routing: the model-version notice (pilot) is returned for display', !!vb.pilot_notice);

  as('admin'); const bad = await fails(() => ai.passPolicy(b1, { newDescription: 'Completely different text about parking fees and shuttle buses.' }));
  check('routing: Admin cannot rewrite the request (spelling and grammar only)', /spelling and grammar/.test(bad), bad);
  await ai.passPolicy(b1, { newDescription: EX.Policy.description.replace(/\.$/, '') + ' .', flagReason: 'Wording may overlap an existing rule.' });
  r = await api.request(b1); check('routing: flag never blocks voting', r.status === 'voting', r.status);
  as('s1'); const notes = (await api.notices(b1)).map((n) => n.kind).sort(); check('routing: the author is told about the edit and the concern', notes.join() === 'flag,grammar_edit', notes.join());
  const revs = await api.revisions(b1); check('routing: the original text is kept (revision history)', revs.length === 2 && revs[0].kind === 'initial' && revs[1].kind === 'admin_grammar', JSON.stringify(revs.map((x) => x.kind)));
  as('s2'); check('routing: voters do not see the concern', (await api.notices(b1)).length === 0);

  as('s1'); const mineBefore = (await api.myResponses()).find((m) => m.request_id === b1)!;
  const rew = await ai.suggestionResponse(b1, 'accepted', [...mineBefore.tags.slice(0, 3), sug!.tag_id]);
  check('routing: accepting the suggestion rewards +1 (author only)', rew.reward === 1, JSON.stringify(rew));
  check('routing: a second response is refused', /already responded/.test(await fails(() => ai.suggestionResponse(b1, 'ignored', mineBefore.tags))));
  as('s2'); check('routing: another user cannot answer for the author', (await fails(() => ai.suggestionResponse(b1, 'accepted', [sug!.tag_id]))) !== '');
  as('s1'); if (depth !== 'none') { const rr = await ai.rateExplanation(b1, 'helpful'); check('routing: rating the explanation rewards +1', rr.reward === 1, JSON.stringify(rr)); }
  const tags = await api.allAiTags(); check('routing: suggested tag has a readable name', tags.some((t) => t.tag_id === sug!.tag_id && t.tag_name === sug!.tag_name) && tags.length === 108, `${tags.length}`);
  const cats = await api.categories(); check('routing: 12 categories are readable', cats.length === 12);
  as('f1'); const f1 = await api.myResponses(); void f1; as('s2'); const vote = await fails(async () => { const q = await api.questions(b1); await api.castVote(q[0].id, 'yes', [sug!.tag_id], 'The tag list now includes the AI tags.'); });
  check('routing: a voter can use the AI tag vocabulary when voting', vote === '', vote);

  const c1 = await mk('s1', EX['Non-policy']); as('s1'); const vc = await until(() => ai.request(c1), (x) => x.ai_status === 'ok');
  r = await api.request(c1); check('routing: Non-policy stops with a reason the author can read', r.status === 'not_policy' && /edit your request/.test(vc.non_policy_reason || ''), `${r.status}`);
  check('routing: resubmitting unchanged text is refused', /Change the text/.test(await fails(() => ai.resubmit(c1, { title: r.title, description: r.description || '' }))));
  await ai.resubmit(c1, { title: 'Add a recycling rule for campus buildings', description: 'The university should adopt a recycling policy for every campus building. Can the rules be changed to require it?' });
  r = await api.request(c1); check('routing: edit and resubmit sends it back through the AI', r.status === 'ai_pending', r.status);
  const vc2 = await until(() => ai.request(c1), (x) => x.ai_status === 'ok' && x.request_status !== 'ai_pending'); check('routing: second AI check ran on the new text', vc2.request_status !== 'ai_pending' && vc2.ai_status === 'ok', vc2.request_status);

  const d1 = await mk('s2', EX.Ambiguous); as('s2'); const vd = await until(() => ai.request(d1), (x) => x.ai_status === 'ok');
  r = await api.request(d1); check('routing: Ambiguous waits for the System Admin', r.status === 'ambiguous_review', r.status);
  check('routing: Ambiguous carries advisory category and a reason', vd.prediction?.advisory === true && !!vd.prediction.route_reason && !!vd.prediction.category, JSON.stringify(vd.prediction)?.slice(0, 200));
  as('admin'); check('routing: resolving needs written reasoning', /reasoning/i.test(await fails(() => ai.resolveAmbiguous(d1, 'Policy', 'short'))));
  await ai.resolveAmbiguous(d1, 'Policy', 'Clearly asks for a rule change to the attendance policy.', 'mixed_issues');
  r = await api.request(d1); check('routing: resolved as Policy opens voting', r.status === 'voting' && r.ambiguous_resolution === 'Policy', `${r.status}`);
  as('s2'); const vd2 = await until(() => ai.request(d1), (x) => !!x.author?.suggestion, 30000); check('routing: the tag suggestion for a resolved Ambiguous request is made by the worker', !!vd2.author?.suggestion, JSON.stringify(vd2.author));

  /* ------------------------------------------------ AI console and admin-only diagnostics */
  as('admin'); const eng = await ai.engine();
  check('console: engine, freeze hash and BGE embedder', eng.engine.freeze_hash === '3e42d2dd9c09a527' && eng.engine.embedder.kind === 'bge' && eng.engine.explainer, JSON.stringify(eng.engine).slice(0, 200));
  check('console: worker running and the model matches the database', eng.worker.running === true && eng.worker.model_ok === true && (eng.worker.triaged || 0) >= 5, JSON.stringify(eng.worker));
  const learn = await ai.learning(); check('console: learning status needs 150 events and 15 labels', learn.min_feedback_events === 150 && learn.min_verified_labels === 15 && learn.update_cycle_allowed === false, JSON.stringify(learn));
  const models = await ai.models(); check('console: model versions list', models.length === 1 && models[0].status === 'active', JSON.stringify(models.map((m) => m.status)));
  check('console: fairness monitor returns rows', Array.isArray(await ai.fairness()));
  as('s1'); check('console: students are refused', /System Admin/.test(await fails(() => ai.engine())) && /System Admin/.test(await fails(() => ai.learning())));
  as('admin'); const an = await analyzeEquiAI({ title: EX.Policy.title, description: EX.Policy.description }); check('diagnostic analyze (admin only, nothing stored)', an.model1.predicted_class === 'Policy' && an.bandit == null, JSON.stringify(an).slice(0, 120));
  as('s1'); check('diagnostic analyze is refused for students', /System Admin/.test(await fails(() => analyzeEquiAI({ title: 'a', description: 'b' }))));

  as('admin'); const back = await fails(() => ai.setMode(true, false));
  check('console: leaving routing is blocked while requests wait for a decision (or allowed when none)', back === '' || /waiting/.test(back), back);
  console.log('E2E_RESULT ' + JSON.stringify(results));
}
main().catch((e) => { console.log('E2E_RESULT ' + JSON.stringify([...results, { name: 'UNEXPECTED ERROR', ok: false, detail: String(e && e.stack || e) }])); process.exit(0); });
