-- Migration 553: Fix teacher_checkins / teacher_check_ins columns, sync triggers, and process_teacher_checkin RPC
-- Resolves PostgreSQL error 42703: column "teacher_id" of relation "teacher_checkins" does not exist

-- 1. Ensure canonical public.teacher_check_ins table exists with dual snake_case & quoted camelCase columns
CREATE TABLE IF NOT EXISTS public.teacher_check_ins (
    id TEXT PRIMARY KEY DEFAULT md5(random()::text || clock_timestamp()::text)::uuid::text,
    teacher_id TEXT,
    "teacherId" TEXT,
    institution_id TEXT,
    "institutionId" TEXT,
    check_in_date DATE DEFAULT CURRENT_DATE,
    "checkInDate" TEXT,
    morning_check_in_time TEXT,
    "morningCheckInTime" TEXT,
    morning_check_in_status TEXT DEFAULT 'Pending',
    "morningCheckInStatus" TEXT DEFAULT 'Pending',
    morning_location TEXT,
    "morningLocation" TEXT,
    morning_notes TEXT,
    "morningNotes" TEXT,
    afternoon_check_in_time TEXT,
    "afternoonCheckInTime" TEXT,
    afternoon_check_in_status TEXT DEFAULT 'Pending',
    "afternoonCheckInStatus" TEXT DEFAULT 'Pending',
    afternoon_location TEXT,
    "afternoonLocation" TEXT,
    afternoon_notes TEXT,
    "afternoonNotes" TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);

-- Ensure all dual columns exist on public.teacher_check_ins if table predated this migration
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS teacher_id TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "teacherId" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS check_in_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "checkInDate" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_check_in_time TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningCheckInTime" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_check_in_status TEXT DEFAULT 'Pending';
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningCheckInStatus" TEXT DEFAULT 'Pending';
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_location TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningLocation" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_notes TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningNotes" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_check_in_time TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonCheckInTime" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_check_in_status TEXT DEFAULT 'Pending';
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonCheckInStatus" TEXT DEFAULT 'Pending';
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_location TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonLocation" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_notes TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonNotes" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

-- 2. Backfill snake_case <-> camelCase on public.teacher_check_ins, heal legacy public.teacher_checkins, migrate rows, and deduplicate
DO $$
BEGIN
    -- Backfill public.teacher_check_ins
    UPDATE public.teacher_check_ins SET teacher_id = "teacherId" WHERE (teacher_id IS NULL OR teacher_id = '') AND "teacherId" IS NOT NULL AND "teacherId" <> '';
    UPDATE public.teacher_check_ins SET "teacherId" = teacher_id WHERE ("teacherId" IS NULL OR "teacherId" = '') AND teacher_id IS NOT NULL AND teacher_id <> '';

    UPDATE public.teacher_check_ins SET institution_id = "institutionId" WHERE (institution_id IS NULL OR institution_id = '') AND "institutionId" IS NOT NULL AND "institutionId" <> '';
    UPDATE public.teacher_check_ins SET "institutionId" = institution_id WHERE ("institutionId" IS NULL OR "institutionId" = '') AND institution_id IS NOT NULL AND institution_id <> '';

    UPDATE public.teacher_check_ins
    SET check_in_date = substr("checkInDate", 1, 10)::DATE
    WHERE check_in_date IS NULL
      AND "checkInDate" IS NOT NULL
      AND "checkInDate" ~ '^\d{4}-\d{2}-\d{2}';

    UPDATE public.teacher_check_ins
    SET "checkInDate" = TO_CHAR(check_in_date::DATE, 'YYYY-MM-DD')
    WHERE ("checkInDate" IS NULL OR "checkInDate" = '')
      AND check_in_date IS NOT NULL;

    UPDATE public.teacher_check_ins SET morning_check_in_time = "morningCheckInTime" WHERE (morning_check_in_time IS NULL OR morning_check_in_time::TEXT = '') AND "morningCheckInTime" IS NOT NULL AND "morningCheckInTime" <> '';
    UPDATE public.teacher_check_ins SET "morningCheckInTime" = morning_check_in_time::TEXT WHERE ("morningCheckInTime" IS NULL OR "morningCheckInTime" = '') AND morning_check_in_time IS NOT NULL;

    UPDATE public.teacher_check_ins SET morning_check_in_status = "morningCheckInStatus" WHERE (morning_check_in_status IS NULL OR morning_check_in_status = '') AND "morningCheckInStatus" IS NOT NULL AND "morningCheckInStatus" <> '';
    UPDATE public.teacher_check_ins SET "morningCheckInStatus" = morning_check_in_status WHERE ("morningCheckInStatus" IS NULL OR "morningCheckInStatus" = '') AND morning_check_in_status IS NOT NULL AND morning_check_in_status <> '';

    UPDATE public.teacher_check_ins SET morning_location = "morningLocation" WHERE (morning_location IS NULL OR morning_location = '') AND "morningLocation" IS NOT NULL AND "morningLocation" <> '';
    UPDATE public.teacher_check_ins SET "morningLocation" = morning_location WHERE ("morningLocation" IS NULL OR "morningLocation" = '') AND morning_location IS NOT NULL AND morning_location <> '';

    UPDATE public.teacher_check_ins SET morning_notes = "morningNotes" WHERE (morning_notes IS NULL OR morning_notes = '') AND "morningNotes" IS NOT NULL AND "morningNotes" <> '';
    UPDATE public.teacher_check_ins SET "morningNotes" = morning_notes WHERE ("morningNotes" IS NULL OR "morningNotes" = '') AND morning_notes IS NOT NULL AND morning_notes <> '';

    UPDATE public.teacher_check_ins SET afternoon_check_in_time = "afternoonCheckInTime" WHERE (afternoon_check_in_time IS NULL OR afternoon_check_in_time::TEXT = '') AND "afternoonCheckInTime" IS NOT NULL AND "afternoonCheckInTime" <> '';
    UPDATE public.teacher_check_ins SET "afternoonCheckInTime" = afternoon_check_in_time::TEXT WHERE ("afternoonCheckInTime" IS NULL OR "afternoonCheckInTime" = '') AND afternoon_check_in_time IS NOT NULL;

    UPDATE public.teacher_check_ins SET afternoon_check_in_status = "afternoonCheckInStatus" WHERE (afternoon_check_in_status IS NULL OR afternoon_check_in_status = '') AND "afternoonCheckInStatus" IS NOT NULL AND "afternoonCheckInStatus" <> '';
    UPDATE public.teacher_check_ins SET "afternoonCheckInStatus" = afternoon_check_in_status WHERE ("afternoonCheckInStatus" IS NULL OR "afternoonCheckInStatus" = '') AND afternoon_check_in_status IS NOT NULL AND afternoon_check_in_status <> '';

    UPDATE public.teacher_check_ins SET afternoon_location = "afternoonLocation" WHERE (afternoon_location IS NULL OR afternoon_location = '') AND "afternoonLocation" IS NOT NULL AND "afternoonLocation" <> '';
    UPDATE public.teacher_check_ins SET "afternoonLocation" = afternoon_location WHERE ("afternoonLocation" IS NULL OR "afternoonLocation" = '') AND afternoon_location IS NOT NULL AND afternoon_location <> '';

    UPDATE public.teacher_check_ins SET afternoon_notes = "afternoonNotes" WHERE (afternoon_notes IS NULL OR afternoon_notes = '') AND "afternoonNotes" IS NOT NULL AND "afternoonNotes" <> '';
    UPDATE public.teacher_check_ins SET "afternoonNotes" = afternoon_notes WHERE ("afternoonNotes" IS NULL OR "afternoonNotes" = '') AND afternoon_notes IS NOT NULL AND afternoon_notes <> '';

    -- Heal legacy public.teacher_checkins table if present (add missing snake_case + camelCase columns, backfill, migrate rows)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'teacher_checkins') THEN
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS teacher_id TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "teacherId" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS institution_id TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS check_in_date DATE DEFAULT CURRENT_DATE;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "checkInDate" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS morning_check_in_time TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "morningCheckInTime" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS morning_check_in_status TEXT DEFAULT 'Pending';
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "morningCheckInStatus" TEXT DEFAULT 'Pending';
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS morning_location TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "morningLocation" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS morning_notes TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "morningNotes" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS afternoon_check_in_time TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "afternoonCheckInTime" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS afternoon_check_in_status TEXT DEFAULT 'Pending';
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "afternoonCheckInStatus" TEXT DEFAULT 'Pending';
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS afternoon_location TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "afternoonLocation" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS afternoon_notes TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "afternoonNotes" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
        ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

        EXECUTE 'UPDATE public.teacher_checkins SET teacher_id = "teacherId" WHERE (teacher_id IS NULL OR teacher_id = '''') AND "teacherId" IS NOT NULL AND "teacherId" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "teacherId" = teacher_id WHERE ("teacherId" IS NULL OR "teacherId" = '''') AND teacher_id IS NOT NULL AND teacher_id <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET institution_id = "institutionId" WHERE (institution_id IS NULL OR institution_id = '''') AND "institutionId" IS NOT NULL AND "institutionId" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "institutionId" = institution_id WHERE ("institutionId" IS NULL OR "institutionId" = '''') AND institution_id IS NOT NULL AND institution_id <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET check_in_date = substr("checkInDate"::TEXT, 1, 10)::DATE WHERE check_in_date IS NULL AND "checkInDate" IS NOT NULL AND "checkInDate"::TEXT ~ ''^\d{4}-\d{2}-\d{2}''';
        EXECUTE 'UPDATE public.teacher_checkins SET "checkInDate" = TO_CHAR(check_in_date::DATE, ''YYYY-MM-DD'') WHERE ("checkInDate" IS NULL OR "checkInDate"::TEXT = '''') AND check_in_date IS NOT NULL';

        EXECUTE 'UPDATE public.teacher_checkins SET morning_check_in_time = "morningCheckInTime" WHERE (morning_check_in_time IS NULL OR morning_check_in_time::TEXT = '''') AND "morningCheckInTime" IS NOT NULL AND "morningCheckInTime"::TEXT <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "morningCheckInTime" = morning_check_in_time::TEXT WHERE ("morningCheckInTime" IS NULL OR "morningCheckInTime"::TEXT = '''') AND morning_check_in_time IS NOT NULL';

        EXECUTE 'UPDATE public.teacher_checkins SET morning_check_in_status = "morningCheckInStatus" WHERE (morning_check_in_status IS NULL OR morning_check_in_status = '''') AND "morningCheckInStatus" IS NOT NULL AND "morningCheckInStatus" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "morningCheckInStatus" = morning_check_in_status WHERE ("morningCheckInStatus" IS NULL OR "morningCheckInStatus" = '''') AND morning_check_in_status IS NOT NULL AND morning_check_in_status <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET morning_location = "morningLocation" WHERE (morning_location IS NULL OR morning_location = '''') AND "morningLocation" IS NOT NULL AND "morningLocation" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "morningLocation" = morning_location WHERE ("morningLocation" IS NULL OR "morningLocation" = '''') AND morning_location IS NOT NULL AND morning_location <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET morning_notes = "morningNotes" WHERE (morning_notes IS NULL OR morning_notes = '''') AND "morningNotes" IS NOT NULL AND "morningNotes" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "morningNotes" = morning_notes WHERE ("morningNotes" IS NULL OR "morningNotes" = '''') AND morning_notes IS NOT NULL AND morning_notes <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET afternoon_check_in_time = "afternoonCheckInTime" WHERE (afternoon_check_in_time IS NULL OR afternoon_check_in_time::TEXT = '''') AND "afternoonCheckInTime" IS NOT NULL AND "afternoonCheckInTime"::TEXT <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "afternoonCheckInTime" = afternoon_check_in_time::TEXT WHERE ("afternoonCheckInTime" IS NULL OR "afternoonCheckInTime"::TEXT = '''') AND afternoon_check_in_time IS NOT NULL';

        EXECUTE 'UPDATE public.teacher_checkins SET afternoon_check_in_status = "afternoonCheckInStatus" WHERE (afternoon_check_in_status IS NULL OR afternoon_check_in_status = '''') AND "afternoonCheckInStatus" IS NOT NULL AND "afternoonCheckInStatus" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "afternoonCheckInStatus" = afternoon_check_in_status WHERE ("afternoonCheckInStatus" IS NULL OR "afternoonCheckInStatus" = '''') AND afternoon_check_in_status IS NOT NULL AND afternoon_check_in_status <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET afternoon_location = "afternoonLocation" WHERE (afternoon_location IS NULL OR afternoon_location = '''') AND "afternoonLocation" IS NOT NULL AND "afternoonLocation" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "afternoonLocation" = afternoon_location WHERE ("afternoonLocation" IS NULL OR "afternoonLocation" = '''') AND afternoon_location IS NOT NULL AND afternoon_location <> ''''';

        EXECUTE 'UPDATE public.teacher_checkins SET afternoon_notes = "afternoonNotes" WHERE (afternoon_notes IS NULL OR afternoon_notes = '''') AND "afternoonNotes" IS NOT NULL AND "afternoonNotes" <> ''''';
        EXECUTE 'UPDATE public.teacher_checkins SET "afternoonNotes" = afternoon_notes WHERE ("afternoonNotes" IS NULL OR "afternoonNotes" = '''') AND afternoon_notes IS NOT NULL AND afternoon_notes <> ''''';

        -- Migrate any uncopied rows from legacy public.teacher_checkins into canonical public.teacher_check_ins
        EXECUTE $mig$
            INSERT INTO public.teacher_check_ins (
                id, teacher_id, "teacherId", institution_id, "institutionId",
                check_in_date, "checkInDate",
                morning_check_in_time, "morningCheckInTime",
                morning_check_in_status, "morningCheckInStatus",
                morning_location, "morningLocation",
                morning_notes, "morningNotes",
                afternoon_check_in_time, "afternoonCheckInTime",
                afternoon_check_in_status, "afternoonCheckInStatus",
                afternoon_location, "afternoonLocation",
                afternoon_notes, "afternoonNotes",
                created_at, updated_at
            )
            SELECT
                COALESCE(NULLIF(src.id::TEXT, ''), md5(random()::text || clock_timestamp()::text)::uuid::text),
                src.teacher_id::TEXT,
                src.teacher_id::TEXT,
                src.institution_id::TEXT,
                src.institution_id::TEXT,
                COALESCE(src.check_in_date::DATE, CURRENT_DATE),
                TO_CHAR(COALESCE(src.check_in_date::DATE, CURRENT_DATE), 'YYYY-MM-DD'),
                src.morning_check_in_time::TEXT,
                src.morning_check_in_time::TEXT,
                COALESCE(NULLIF(src.morning_check_in_status::TEXT, ''), 'Pending'),
                COALESCE(NULLIF(src.morning_check_in_status::TEXT, ''), 'Pending'),
                src.morning_location::TEXT,
                src.morning_location::TEXT,
                src.morning_notes::TEXT,
                src.morning_notes::TEXT,
                src.afternoon_check_in_time::TEXT,
                src.afternoon_check_in_time::TEXT,
                COALESCE(NULLIF(src.afternoon_check_in_status::TEXT, ''), 'Pending'),
                COALESCE(NULLIF(src.afternoon_check_in_status::TEXT, ''), 'Pending'),
                src.afternoon_location::TEXT,
                src.afternoon_location::TEXT,
                src.afternoon_notes::TEXT,
                src.afternoon_notes::TEXT,
                COALESCE(src.created_at::TIMESTAMPTZ, CURRENT_TIMESTAMP),
                COALESCE(src.updated_at::TIMESTAMPTZ, CURRENT_TIMESTAMP)
            FROM public.teacher_checkins src
            WHERE src.teacher_id IS NOT NULL
              AND src.teacher_id::TEXT <> ''
              AND NOT EXISTS (
                  SELECT 1 FROM public.teacher_check_ins dst
                  WHERE dst.teacher_id::TEXT = src.teacher_id::TEXT
                    AND dst.check_in_date::DATE = COALESCE(src.check_in_date::DATE, CURRENT_DATE)
              )
              AND NOT EXISTS (
                  SELECT 1 FROM public.teacher_check_ins dst2
                  WHERE dst2.id::TEXT = src.id::TEXT
              )
        $mig$;

        CREATE INDEX IF NOT EXISTS idx_legacy_teacher_checkins_teacher ON public.teacher_checkins(teacher_id);
        CREATE INDEX IF NOT EXISTS idx_legacy_teacher_checkins_institution ON public.teacher_checkins(institution_id);
        CREATE INDEX IF NOT EXISTS idx_legacy_teacher_checkins_date ON public.teacher_checkins(check_in_date DESC);
    END IF;

    -- Deduplicate any duplicate (teacher_id, check_in_date) rows in public.teacher_check_ins before adding unique index
    DELETE FROM public.teacher_check_ins a
    USING (
        SELECT id,
               ROW_NUMBER() OVER (
                   PARTITION BY teacher_id, check_in_date
                   ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
               ) AS rn
        FROM public.teacher_check_ins
        WHERE teacher_id IS NOT NULL AND check_in_date IS NOT NULL
    ) b
    WHERE a.id = b.id AND b.rn > 1;
END $$;

-- 3. Indexes & uniqueness on public.teacher_check_ins
CREATE UNIQUE INDEX IF NOT EXISTS uq_teacher_check_ins_teacher_date ON public.teacher_check_ins (teacher_id, check_in_date);
CREATE INDEX IF NOT EXISTS idx_teacher_check_ins_inst_date_553 ON public.teacher_check_ins (institution_id, check_in_date DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_check_ins_teacher_date_553 ON public.teacher_check_ins (teacher_id, check_in_date DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_check_ins_teacher_camel ON public.teacher_check_ins ("teacherId");
CREATE INDEX IF NOT EXISTS idx_teacher_check_ins_inst_camel ON public.teacher_check_ins ("institutionId");

-- 4. Trigger to keep snake_case and quoted camelCase columns in sync on every INSERT / UPDATE
CREATE OR REPLACE FUNCTION public.sync_teacher_check_ins_columns()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.teacher_id IS NOT NULL AND (NEW."teacherId" IS NULL OR NEW."teacherId" = '') THEN
        NEW."teacherId" := NEW.teacher_id;
    ELSIF NEW."teacherId" IS NOT NULL AND (NEW.teacher_id IS NULL OR NEW.teacher_id = '') THEN
        NEW.teacher_id := NEW."teacherId";
    END IF;

    IF NEW.institution_id IS NOT NULL AND (NEW."institutionId" IS NULL OR NEW."institutionId" = '') THEN
        NEW."institutionId" := NEW.institution_id;
    ELSIF NEW."institutionId" IS NOT NULL AND (NEW.institution_id IS NULL OR NEW.institution_id = '') THEN
        NEW.institution_id := NEW."institutionId";
    END IF;

    IF NEW.check_in_date IS NOT NULL AND (NEW."checkInDate" IS NULL OR NEW."checkInDate"::TEXT = '') THEN
        NEW."checkInDate" := TO_CHAR(NEW.check_in_date::DATE, 'YYYY-MM-DD');
    ELSIF NEW."checkInDate" IS NOT NULL AND NEW."checkInDate"::TEXT ~ '^\d{4}-\d{2}-\d{2}' AND NEW.check_in_date IS NULL THEN
        NEW.check_in_date := substr(NEW."checkInDate"::TEXT, 1, 10)::DATE;
    END IF;

    IF NEW.morning_check_in_time IS NOT NULL AND (NEW."morningCheckInTime" IS NULL OR NEW."morningCheckInTime" = '') THEN
        NEW."morningCheckInTime" := NEW.morning_check_in_time::TEXT;
    ELSIF NEW."morningCheckInTime" IS NOT NULL AND (NEW.morning_check_in_time IS NULL OR NEW.morning_check_in_time::TEXT = '') THEN
        NEW.morning_check_in_time := NEW."morningCheckInTime";
    END IF;

    IF NEW.morning_check_in_status IS NOT NULL AND (NEW."morningCheckInStatus" IS NULL OR NEW."morningCheckInStatus" = '') THEN
        NEW."morningCheckInStatus" := NEW.morning_check_in_status;
    ELSIF NEW."morningCheckInStatus" IS NOT NULL AND (NEW.morning_check_in_status IS NULL OR NEW.morning_check_in_status = '') THEN
        NEW.morning_check_in_status := NEW."morningCheckInStatus";
    END IF;

    IF NEW.morning_location IS NOT NULL AND (NEW."morningLocation" IS NULL OR NEW."morningLocation" = '') THEN
        NEW."morningLocation" := NEW.morning_location;
    ELSIF NEW."morningLocation" IS NOT NULL AND (NEW.morning_location IS NULL OR NEW.morning_location = '') THEN
        NEW.morning_location := NEW."morningLocation";
    END IF;

    IF NEW.morning_notes IS NOT NULL AND (NEW."morningNotes" IS NULL OR NEW."morningNotes" = '') THEN
        NEW."morningNotes" := NEW.morning_notes;
    ELSIF NEW."morningNotes" IS NOT NULL AND (NEW.morning_notes IS NULL OR NEW.morning_notes = '') THEN
        NEW.morning_notes := NEW."morningNotes";
    END IF;

    IF NEW.afternoon_check_in_time IS NOT NULL AND (NEW."afternoonCheckInTime" IS NULL OR NEW."afternoonCheckInTime" = '') THEN
        NEW."afternoonCheckInTime" := NEW.afternoon_check_in_time::TEXT;
    ELSIF NEW."afternoonCheckInTime" IS NOT NULL AND (NEW.afternoon_check_in_time IS NULL OR NEW.afternoon_check_in_time::TEXT = '') THEN
        NEW.afternoon_check_in_time := NEW."afternoonCheckInTime";
    END IF;

    IF NEW.afternoon_check_in_status IS NOT NULL AND (NEW."afternoonCheckInStatus" IS NULL OR NEW."afternoonCheckInStatus" = '') THEN
        NEW."afternoonCheckInStatus" := NEW.afternoon_check_in_status;
    ELSIF NEW."afternoonCheckInStatus" IS NOT NULL AND (NEW.afternoon_check_in_status IS NULL OR NEW.afternoon_check_in_status = '') THEN
        NEW.afternoon_check_in_status := NEW."afternoonCheckInStatus";
    END IF;

    IF NEW.afternoon_location IS NOT NULL AND (NEW."afternoonLocation" IS NULL OR NEW."afternoonLocation" = '') THEN
        NEW."afternoonLocation" := NEW.afternoon_location;
    ELSIF NEW."afternoonLocation" IS NOT NULL AND (NEW.afternoon_location IS NULL OR NEW.afternoon_location = '') THEN
        NEW.afternoon_location := NEW."afternoonLocation";
    END IF;

    IF NEW.afternoon_notes IS NOT NULL AND (NEW."afternoonNotes" IS NULL OR NEW."afternoonNotes" = '') THEN
        NEW."afternoonNotes" := NEW.afternoon_notes;
    ELSIF NEW."afternoonNotes" IS NOT NULL AND (NEW.afternoon_notes IS NULL OR NEW.afternoon_notes = '') THEN
        NEW.afternoon_notes := NEW."afternoonNotes";
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_teacher_check_ins_columns ON public.teacher_check_ins;
CREATE TRIGGER trg_sync_teacher_check_ins_columns
BEFORE INSERT OR UPDATE ON public.teacher_check_ins
FOR EACH ROW
EXECUTE FUNCTION public.sync_teacher_check_ins_columns();

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'teacher_checkins') THEN
        DROP TRIGGER IF EXISTS trg_sync_teacher_checkins_columns ON public.teacher_checkins;
        CREATE TRIGGER trg_sync_teacher_checkins_columns
        BEFORE INSERT OR UPDATE ON public.teacher_checkins
        FOR EACH ROW
        EXECUTE FUNCTION public.sync_teacher_check_ins_columns();
    END IF;
END $$;

-- 5. Recreate public.process_teacher_checkin targeting canonical public.teacher_check_ins
DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT);
DROP FUNCTION IF EXISTS public.process_teacher_checkin(UUID, UUID, VARCHAR, VARCHAR, TEXT);
DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMP WITH TIME ZONE);

CREATE OR REPLACE FUNCTION public.process_teacher_checkin(
    p_teacher_id TEXT,
    p_institution_id TEXT,
    p_checkin_type VARCHAR(20),
    p_location VARCHAR(255) DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_timetable_entry_id TEXT DEFAULT NULL,
    p_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
    v_checkin_id TEXT;
    v_current_time TIME := COALESCE(p_timestamp::time, CURRENT_TIME);
    v_current_date DATE := COALESCE(p_timestamp::date, CURRENT_DATE);
    v_date_str TEXT := TO_CHAR(COALESCE(p_timestamp::date, CURRENT_DATE), 'YYYY-MM-DD');
    v_status TEXT;
    v_new_id TEXT := md5(random()::text || clock_timestamp()::text || COALESCE(p_teacher_id, ''))::uuid::text;
BEGIN
    v_status := CASE
        WHEN p_checkin_type = 'Morning' THEN
            CASE WHEN v_current_time <= TIME '08:00:00' THEN 'On Time' ELSE 'Late' END
        ELSE
            CASE WHEN v_current_time <= TIME '16:00:00' THEN 'On Time' ELSE 'Late' END
    END;

    SELECT id::TEXT INTO v_checkin_id
    FROM public.teacher_check_ins
    WHERE teacher_id = p_teacher_id
      AND check_in_date = v_current_date
    LIMIT 1;

    IF FOUND THEN
        UPDATE public.teacher_check_ins
        SET
            institution_id = COALESCE(p_institution_id, institution_id),
            "institutionId" = COALESCE(p_institution_id, "institutionId"),
            morning_check_in_time = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE morning_check_in_time END,
            "morningCheckInTime" = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE "morningCheckInTime" END,
            morning_check_in_status = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE morning_check_in_status END,
            "morningCheckInStatus" = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE "morningCheckInStatus" END,
            morning_location = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE morning_location END,
            "morningLocation" = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE "morningLocation" END,
            morning_notes = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE morning_notes END,
            "morningNotes" = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE "morningNotes" END,
            afternoon_check_in_time = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE afternoon_check_in_time END,
            "afternoonCheckInTime" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE "afternoonCheckInTime" END,
            afternoon_check_in_status = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE afternoon_check_in_status END,
            "afternoonCheckInStatus" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE "afternoonCheckInStatus" END,
            afternoon_location = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE afternoon_location END,
            "afternoonLocation" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE "afternoonLocation" END,
            afternoon_notes = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE afternoon_notes END,
            "afternoonNotes" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE "afternoonNotes" END,
            updated_at = CURRENT_TIMESTAMP,
            "updatedAt" = CURRENT_TIMESTAMP::TEXT
        WHERE id::TEXT = v_checkin_id;
    ELSE
        BEGIN
            INSERT INTO public.teacher_check_ins (
                id,
                teacher_id, "teacherId",
                institution_id, "institutionId",
                check_in_date, "checkInDate",
                morning_check_in_time, "morningCheckInTime",
                morning_check_in_status, "morningCheckInStatus",
                morning_location, "morningLocation",
                morning_notes, "morningNotes",
                afternoon_check_in_time, "afternoonCheckInTime",
                afternoon_check_in_status, "afternoonCheckInStatus",
                afternoon_location, "afternoonLocation",
                afternoon_notes, "afternoonNotes",
                created_at, "createdAt",
                updated_at, "updatedAt"
            ) VALUES (
                v_new_id,
                p_teacher_id, p_teacher_id,
                p_institution_id, p_institution_id,
                v_current_date, v_date_str,
                CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE NULL END,
                CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE NULL END,
                CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE 'Pending' END,
                CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE 'Pending' END,
                CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE NULL END,
                CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE NULL END,
                CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE NULL END,
                CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE 'Pending' END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE 'Pending' END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE NULL END,
                CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE NULL END,
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP::TEXT,
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP::TEXT
            )
            RETURNING id::TEXT INTO v_checkin_id;
        EXCEPTION WHEN unique_violation THEN
            UPDATE public.teacher_check_ins
            SET
                institution_id = COALESCE(p_institution_id, institution_id),
                "institutionId" = COALESCE(p_institution_id, "institutionId"),
                morning_check_in_time = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE morning_check_in_time END,
                "morningCheckInTime" = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE "morningCheckInTime" END,
                morning_check_in_status = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE morning_check_in_status END,
                "morningCheckInStatus" = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE "morningCheckInStatus" END,
                morning_location = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE morning_location END,
                "morningLocation" = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE "morningLocation" END,
                morning_notes = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE morning_notes END,
                "morningNotes" = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE "morningNotes" END,
                afternoon_check_in_time = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE afternoon_check_in_time END,
                "afternoonCheckInTime" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE "afternoonCheckInTime" END,
                afternoon_check_in_status = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE afternoon_check_in_status END,
                "afternoonCheckInStatus" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE "afternoonCheckInStatus" END,
                afternoon_location = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE afternoon_location END,
                "afternoonLocation" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE "afternoonLocation" END,
                afternoon_notes = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE afternoon_notes END,
                "afternoonNotes" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE "afternoonNotes" END,
                updated_at = CURRENT_TIMESTAMP,
                "updatedAt" = CURRENT_TIMESTAMP::TEXT
            WHERE teacher_id = p_teacher_id
              AND check_in_date = v_current_date
            RETURNING id::TEXT INTO v_checkin_id;
        END;
    END IF;

    -- Safely mark reminder as acknowledged if reminder table/columns exist
    BEGIN
        UPDATE public.teacher_checkin_reminders
        SET status = 'Acknowledged',
            acknowledged_at = CURRENT_TIMESTAMP
        WHERE teacher_id = p_teacher_id
          AND reminder_date = v_current_date
          AND reminder_type = p_checkin_type;
    EXCEPTION WHEN undefined_table OR undefined_column THEN
        NULL;
    END;

    RETURN v_checkin_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMP WITH TIME ZONE) TO anon, authenticated, service_role;

-- 6. Recreate views pointing cleanly at public.teacher_check_ins with LEFT JOINs
DROP VIEW IF EXISTS public.v_today_teacher_checkins CASCADE;
DROP VIEW IF EXISTS public.v_teacher_checkins CASCADE;

CREATE OR REPLACE VIEW public.v_today_teacher_checkins
WITH (security_invoker = true) AS
SELECT
    tc.id,
    tc.teacher_id,
    tc.institution_id,
    tc.check_in_date,
    tc.morning_check_in_time,
    tc.morning_check_in_status,
    tc.morning_location,
    tc.morning_notes,
    tc.afternoon_check_in_time,
    tc.afternoon_check_in_status,
    tc.afternoon_location,
    tc.afternoon_notes,
    tc.created_at,
    tc.updated_at,
    u.name AS teacher_name,
    u.email AS teacher_email,
    i.name AS institution_name,
    CASE
        WHEN tc.morning_check_in_time IS NULL AND CURRENT_TIME > '08:00:00' THEN true
        ELSE false
    END AS morning_overdue,
    CASE
        WHEN tc.afternoon_check_in_time IS NULL AND CURRENT_TIME > '16:00:00' THEN true
        ELSE false
    END AS afternoon_overdue
FROM public.teacher_check_ins tc
LEFT JOIN public.users u ON tc.teacher_id::TEXT = u.id::TEXT
LEFT JOIN public.institutions i ON tc.institution_id::TEXT = i.id::TEXT
WHERE tc.check_in_date = CURRENT_DATE;

GRANT SELECT ON public.v_today_teacher_checkins TO anon, authenticated, service_role;

CREATE OR REPLACE VIEW public.v_teacher_checkins
WITH (security_invoker = true) AS
SELECT
    tc.id,
    tc.teacher_id,
    tc.institution_id,
    tc.check_in_date,
    tc.morning_check_in_time,
    tc.morning_check_in_status,
    tc.morning_location,
    tc.morning_notes,
    tc.afternoon_check_in_time,
    tc.afternoon_check_in_status,
    tc.afternoon_location,
    tc.afternoon_notes,
    tc.created_at,
    tc.updated_at,
    u.name AS teacher_name,
    u.email AS teacher_email,
    i.name AS institution_name,
    CASE
        WHEN tc.morning_check_in_time IS NULL AND (tc.check_in_date < CURRENT_DATE OR CURRENT_TIME > '08:00:00') THEN true
        ELSE false
    END AS morning_overdue,
    CASE
        WHEN tc.afternoon_check_in_time IS NULL AND (tc.check_in_date < CURRENT_DATE OR CURRENT_TIME > '16:00:00') THEN true
        ELSE false
    END AS afternoon_overdue
FROM public.teacher_check_ins tc
LEFT JOIN public.users u ON tc.teacher_id::TEXT = u.id::TEXT
LEFT JOIN public.institutions i ON tc.institution_id::TEXT = i.id::TEXT;

GRANT SELECT ON public.v_teacher_checkins TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
