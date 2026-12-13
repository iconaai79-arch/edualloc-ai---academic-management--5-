-- Migration 569: Dedicated Photographer Branded Studio Page, Letterhead, Logo & Portfolio
ALTER TABLE public.photo_photographers
    ADD COLUMN IF NOT EXISTS studio_slug VARCHAR(80),
    ADD COLUMN IF NOT EXISTS bio TEXT,
    ADD COLUMN IF NOT EXISTS location VARCHAR(160),
    ADD COLUMN IF NOT EXISTS logo_url TEXT,
    ADD COLUMN IF NOT EXISTS cover_url TEXT,
    ADD COLUMN IF NOT EXISTS letterhead_url TEXT,
    ADD COLUMN IF NOT EXISTS footer_image_url TEXT,
    ADD COLUMN IF NOT EXISTS footer_note TEXT,
    ADD COLUMN IF NOT EXISTS accent_color VARCHAR(20) DEFAULT '#4f46e5',
    ADD COLUMN IF NOT EXISTS instagram_url TEXT,
    ADD COLUMN IF NOT EXISTS portfolio_photos JSONB DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS uq_photo_photographers_studio_slug
    ON public.photo_photographers (studio_slug) WHERE studio_slug IS NOT NULL;

NOTIFY pgrst, 'reload schema';
