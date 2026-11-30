-- Supabase 마이그레이션 SQL
-- Supabase Dashboard > SQL Editor 에서 실행

-- 1. public_posts 테이블 생성
CREATE TABLE public_posts (
  id BIGINT PRIMARY KEY,
  content TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  "weightBefore" INTEGER DEFAULT 30,
  "weightAfter" INTEGER DEFAULT 5,
  "weightDiff" INTEGER DEFAULT 25,
  timestamp BIGINT NOT NULL,
  privacy TEXT DEFAULT 'public',
  "trashType" TEXT DEFAULT '캔',
  reactions JSONB DEFAULT '{}'::jsonb,
  comments JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Row Level Security
ALTER TABLE public_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read" ON public_posts
  FOR SELECT USING (true);

CREATE POLICY "Anyone can insert" ON public_posts
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update" ON public_posts
  FOR UPDATE USING (true);

CREATE POLICY "Anyone can delete" ON public_posts
  FOR DELETE USING (true);

-- 3. Realtime 활성화
ALTER PUBLICATION supabase_realtime ADD TABLE public_posts;

-- 4. AI 예약 댓글 지연 시각 (60/90/120분 중 랜덤, 프론트가 저장)
ALTER TABLE public_posts ADD COLUMN IF NOT EXISTS ai_due_at BIGINT;

-- 5. 욕설 → 동물 이모지 자동 치환 (서버측 강제)
--    어떤 클라이언트(웹/앱/API)로 쓰더라도 욕설이 DB에 남지 않고 이모지로 바뀐다.
--    ⚠️ 아래 블록만 SQL Editor 에 새로 실행하면 됩니다 (1~4 는 이미 적용됨).

CREATE OR REPLACE FUNCTION public.emojify_profanity(txt TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  -- 긴 단어부터 처리해야 짧은 단어에 잘리지 않는다 (아래 배열은 길이 내림차순)
  v_words TEXT[] := ARRAY[
    'fucker','씹새끼야','뒤져버리','미친새끼','bitch','whore',
    '개새끼','개세끼','개색끼','개새낀','씹새끼','씹새야','뒤질래','미친놈','미친년','새끼야','느금마','보지마','fuck','shit',
    '한남','새끼','쌍놈','쌍년','썅년','씨발','시발','씨벌','시벌','씨팔','시팔','씨바','병신','느금',
    '애미','애비','엠창','미췬','좆같','ㅈ같','좆까','지랄','지럴','뒤져','뒤질','씹새','씨부','꺼져',
    '보지','창녀','창난','창남','좆을','좆아','좆만','존나','졸라','개같',
    '썅','좆','ㅈㅈ','ㅂㅈ','ㅅㅂ','ㅂㅅ','ㅅㄲ','ㅈㄴ','ㅁㅊ','씹'
  ];
  v_emojis TEXT[] := ARRAY['🐶','🐱','🐻','🐰','🦊','🐼','🐹','🦁'];
  v_res TEXT := txt;
  v_pos INT;
  v_idx INT := 0;
  v_w TEXT;
BEGIN
  IF txt IS NULL OR txt = '' THEN RETURN txt; END IF;

  FOREACH v_w IN ARRAY v_words LOOP
    LOOP
      v_pos := position(lower(v_w) in lower(v_res));
      EXIT WHEN v_pos = 0;
      v_idx := v_idx + 1;
      v_res := overlay(
        v_res
        placing v_emojis[(v_idx % array_length(v_emojis)) + 1]
        from v_pos for char_length(v_w)
      );
    END LOOP;
  END LOOP;

  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sanitize_public_posts()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.content := public.emojify_profanity(NEW.content);

  IF NEW.comments IS NOT NULL AND jsonb_typeof(NEW.comments) = 'array' THEN
    NEW.comments := (
      SELECT COALESCE(jsonb_agg(
        CASE
          WHEN jsonb_typeof(c) = 'object' AND c ? 'text'
            THEN jsonb_set(c, '{text}', to_jsonb(public.emojify_profanity(coalesce(c->>'text',''))), true)
          ELSE c
        END
      ), '[]'::jsonb)
      FROM jsonb_array_elements(NEW.comments) AS c
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sanitize_public_posts ON public_posts;
CREATE TRIGGER sanitize_public_posts
BEFORE INSERT OR UPDATE ON public_posts
FOR EACH ROW EXECUTE FUNCTION public.trg_sanitize_public_posts();

-- 6. (선택) IP 차단용 — 스패머 IP 기록/차단
--    실행하면 공개 글에 IP가 저장되고, 차단된 IP의 글은 저장이 거부됩니다.
-- ALTER TABLE public_posts ADD COLUMN IF NOT EXISTS ip TEXT;
-- CREATE TABLE IF NOT EXISTS banned_ips (
--   ip TEXT PRIMARY KEY,
--   reason TEXT,
--   banned_at TIMESTAMPTZ DEFAULT now()
-- );
