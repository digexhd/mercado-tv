# Mercado TV

Sistema de TV de ofertas (digital signage) para o mercado.

- **Painel**: `https://<usuario>.github.io/mercado-tv/`
- **Player da TV**: `https://<usuario>.github.io/mercado-tv/#/player`

## Rodar no PC
```bash
npm install
npm run dev        # modo demonstração (sem .env) ou nuvem (com .env.local)
```

## Estrutura
- `src/art/` — motor que desenha as artes promocionais (canvas 1920×1080)
- `src/data/` — dados: `db.ts` (demonstração, no navegador) e `cloud.ts` (Supabase)
- `src/pages/` — telas do painel
- `src/player/` — tela da TV
- `supabase/schema.sql` — estrutura do banco (rodar no SQL Editor do Supabase)
