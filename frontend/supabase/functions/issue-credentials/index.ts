// EquiAI – issue credentials after Admin verifies a role
// Sends email via Gmail SMTP (no Resend required)
// Secrets: GMAIL_USER, GMAIL_APP_PASSWORD, FROM_EMAIL, APP_URL
// Deploy: supabase functions deploy issue-credentials

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  try {
    const { email, role, full_name } = await req.json();

    if (!email || !role) {
      return new Response(JSON.stringify({ error: 'email and role required' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (!['faculty', 'executive', 'admin', 'student'].includes(role)) {
      return new Response(JSON.stringify({ error: 'invalid role' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const gmailUser = Deno.env.get('GMAIL_USER') || '';
    const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD') || '';
    const fromEmail = Deno.env.get('FROM_EMAIL') || gmailUser;
    const appUrl = Deno.env.get('APP_URL') || 'http://localhost:8081';

    // 1) Caller must be logged-in Admin
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
    });

    const { data: { user: caller } } = await userClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const { data: callerProf } = await userClient
      .from('profiles')
      .select('role, full_name')
      .eq('id', caller.id)
      .maybeSingle();

    if (callerProf?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Only Admins can issue credentials' }), {
        status: 403,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // 2) Service-role client
    const admin = createClient(supabaseUrl, serviceKey);

    // 3) Find auth user by email (paginate if needed)
    let target: { id: string; email?: string; user_metadata?: Record<string, unknown> } | undefined;
    for (let page = 1; page <= 5 && !target; page++) {
      const { data: listed, error: listErr } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (listErr) throw listErr;
      target = (listed?.users || []).find(
        (u) => (u.email || '').toLowerCase() === String(email).toLowerCase(),
      );
      if (!(listed?.users || []).length) break;
    }

    if (!target) {
      return new Response(JSON.stringify({ error: 'No auth user with that email' }), {
        status: 404,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // 4) Temporary password
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
    let temp = '';
    for (let i = 0; i < 12; i++) {
      temp += chars[Math.floor(Math.random() * chars.length)];
    }

    // 5) Set password
    const { error: upErr } = await admin.auth.admin.updateUserById(target.id, {
      password: temp,
    });
    if (upErr) throw upErr;

    // 6) Profile role
    const { error: roleErr } = await admin
      .from('profiles')
      .update({
        role,
        must_change_password: role !== 'student',
        verified_at: new Date().toISOString(),
        verified_by_name: callerProf?.full_name || caller.email,
      })
      .eq('id', target.id);

    if (roleErr) throw roleErr;

    // 7) Email via Gmail SMTP
    const name = full_name || (target.user_metadata?.full_name as string) || email;
    const subject = 'EquiAI account verified — your login details';
    const bodyText =
`Hello ${name},

Your EquiAI account has been verified by Admin.

Role: ${role}
Email: ${email}
Temporary password: ${temp}

1. Sign in at ${appUrl}
2. You will be asked to set a new password — please change it immediately.
3. Your role (${role}) is already assigned — no role picker is needed at login.

— EquiAI`;

    let emailed = false;
    let emailError = '';

    if (gmailUser && gmailPass) {
      try {
        const client = new SMTPClient({
          connection: {
            hostname: 'smtp.gmail.com',
            port: 465,
            tls: true,
            auth: {
              username: gmailUser,
              password: gmailPass,
            },
          },
        });

        await client.send({
          from: fromEmail.includes('<') ? fromEmail : `EquiAI <${fromEmail}>`,
          to: email,
          subject,
          content: bodyText,
        });
        await client.close();
        emailed = true;
      } catch (mailErr) {
        emailError = mailErr instanceof Error ? mailErr.message : String(mailErr);
      }
    } else {
      emailError =
        'GMAIL_USER / GMAIL_APP_PASSWORD not set. Password was still set; Admin must share it manually.';
    }

    return new Response(
      JSON.stringify({
        ok: true,
        email,
        role,
        temporary_password: temp,
        emailed,
        email_error: emailError || null,
      }),
      { headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : String(e) }),
      {
        status: 500,
        headers: { ...cors, 'Content-Type': 'application/json' },
      },
    );
  }
});
