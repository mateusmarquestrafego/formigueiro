// Formigueiro: manda os avisos que estão na hora. Quem chama é o agendador do banco (etapa19-agenda.sql), com a chave no cabeçalho.
// As chaves de envio são criadas aqui na primeira vez e ficam só no banco: não existe cópia no computador nem no GitHub.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
type Aviso = { t: string; b: string; g: string; k: string; e: string; p: string; a: string }

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await sb.rpc(fn, args)
  if (error) throw error
  return data
}

Deno.serve(async (req) => {
  const p_secret = req.headers.get('x-chave') ?? ''
  try {
    let k = await rpc('push_keys', { p_secret, p_pub: null, p_priv: null })
    if (!k.priv) {
      const n = webpush.generateVAPIDKeys()
      k = await rpc('push_keys', { p_secret, p_pub: n.publicKey, p_priv: n.privateKey })
    }
    webpush.setVapidDetails('https://mateusmarquestrafego.github.io/formigueiro/', k.pub, k.priv)
    let ok = 0, falhou = 0
    for (let volta = 0; volta < 5; volta++) {
      const l: Aviso[] = await rpc('push_take', { p_secret })
      if (!l.length) break
      const fora: string[] = []
      for (let i = 0; i < l.length; i += 25) {
        await Promise.all(l.slice(i, i + 25).map(async (x) => {
          try {
            await webpush.sendNotification({ endpoint: x.e, keys: { p256dh: x.p, auth: x.a } }, JSON.stringify({ t: x.t, b: x.b, g: x.g, k: x.k }), { TTL: 6 * 3600, urgency: 'high' })
            ok++
          } catch (e: any) {
            falhou++
            if (e?.statusCode === 404 || e?.statusCode === 410) fora.push(x.e)
            else console.error('envio falhou', e?.statusCode, String(e?.body ?? e?.message).slice(0, 200))
          }
        }))
      }
      if (fora.length) await rpc('push_gone', { p_secret, p_ends: fora })
    }
    return Response.json({ ok, falhou })
  } catch (e: any) {
    console.error(e?.message)
    return Response.json({ erro: true }, { status: 403 })
  }
})
