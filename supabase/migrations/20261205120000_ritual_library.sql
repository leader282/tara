-- A production ritual library, shipped as a migration so hosted Supabase gets it from `db push`
-- (seed.sql only runs on a local reset). Ids are derived from a stable slug, so re-running the
-- upsert never duplicates a ritual and edits to the copy land on the same row.

insert into public.ritual_templates (id, title, description, category, prompt, input_type, is_active)
select
  md5('tara-ritual:' || library.slug)::uuid,
  library.title,
  library.description,
  library.category,
  library.prompt,
  library.input_type,
  true
from (
  values
    -- Check-in
    ('checkin-three-words', 'Three words', 'Sum up the day in three words, no explaining needed.', 'daily_checkin', 'Describe your day in exactly three words.', 'text'),
    ('checkin-energy', 'Battery level', 'A quick read on how much energy you have left.', 'daily_checkin', 'What percent is your battery at right now, and what drained or charged it?', 'text'),
    ('checkin-highlow', 'Rose and thorn', 'One high, one low. The classic for a reason.', 'daily_checkin', 'What was your rose (best moment) and thorn (hardest moment) today?', 'text'),
    ('checkin-color', 'Color of the day', 'Some days are yellow. Some are grey.', 'daily_checkin', 'If today were a color, which one would it be and why?', 'text'),
    ('checkin-soundtrack', 'Today''s soundtrack', 'The background music of your day.', 'daily_checkin', 'What song would play over a montage of your day?', 'text'),
    ('checkin-emoji', 'Emoji report', 'Let three emojis do the talking.', 'daily_checkin', 'Tell the story of today in three emojis, then one sentence.', 'text'),
    ('checkin-surprise', 'Small surprise', 'Something you didn''t see coming.', 'daily_checkin', 'What surprised you today, even a little?', 'text'),
    ('checkin-busy', 'What filled today', 'Where did the hours actually go?', 'daily_checkin', 'What took up most of your day, and how do you feel about it?', 'text'),
    ('checkin-need', 'What I need tonight', 'Say what would help, plainly.', 'daily_checkin', 'What is one thing you need tonight: rest, a laugh, a talk, or something else?', 'text'),
    ('checkin-proud', 'Quietly proud', 'A win that nobody else noticed.', 'daily_checkin', 'What is something you did today that you are quietly proud of?', 'text'),
    ('checkin-ate', 'Best bite', 'Food is a love language too.', 'daily_checkin', 'What was the best thing you ate today?', 'text_or_photo'),
    ('checkin-laugh', 'Made me laugh', 'Share the funniest moment of the day.', 'daily_checkin', 'What made you laugh today?', 'text'),
    ('checkin-forecast', 'Tomorrow''s forecast', 'Peek at what is coming next.', 'daily_checkin', 'What does tomorrow look like for you, and is there anything you''re nervous or excited about?', 'text'),
    ('checkin-mind', 'On my mind', 'Whatever keeps floating back up.', 'daily_checkin', 'What has been on your mind the most today?', 'text'),
    ('checkin-scale', 'One to ten', 'A number and a reason.', 'daily_checkin', 'On a scale of one to ten, how was today? What would have made it one point higher?', 'text'),

    -- Gratitude
    ('grat-you-today', 'Thank you for', 'A specific thank-you lands differently.', 'gratitude', 'What is something your partner did recently that you want to thank them for?', 'text'),
    ('grat-ordinary', 'Ordinary magic', 'The everyday things that are secretly great.', 'gratitude', 'What ordinary thing are you grateful for today that you usually take for granted?', 'text'),
    ('grat-person', 'Someone who helped', 'Gratitude for the people around you.', 'gratitude', 'Who made your day a little easier, and how?', 'text'),
    ('grat-body', 'Thank your body', 'For carrying you through the day.', 'gratitude', 'What is one thing your body did for you today that you''re thankful for?', 'text'),
    ('grat-trait', 'A trait I love', 'Name a quality, not just a moment.', 'gratitude', 'What is one quality of your partner''s that you are grateful for this week?', 'text'),
    ('grat-past-self', 'Thanks, past me', 'Credit to the version of you who planned ahead.', 'gratitude', 'What is something past-you did that present-you is grateful for?', 'text'),
    ('grat-place', 'A place I''m glad for', 'Where you are matters.', 'gratitude', 'What is one thing about where you live that you appreciate today?', 'text_or_photo'),
    ('grat-hard', 'Hidden gift', 'Sometimes the hard thing taught us something.', 'gratitude', 'What is a challenge from this year that you are now a little grateful for?', 'text'),
    ('grat-us', 'Grateful for us', 'Something about this relationship you''d never trade.', 'gratitude', 'What is one thing about us that you feel lucky to have?', 'text'),
    ('grat-small-joy', 'Tiny joy', 'The smaller the better.', 'gratitude', 'What is the tiniest thing that brought you joy today?', 'text'),
    ('grat-learned', 'Learned today', 'Gratitude for growing.', 'gratitude', 'What did you learn today that you''re glad to know?', 'text'),
    ('grat-comfort', 'Comfort object', 'The thing that always helps.', 'gratitude', 'What is a comfort item, food, or ritual you are thankful for lately?', 'text_or_photo'),

    -- Together, apart
    ('para-window', 'Out the window', 'Swap views for a moment.', 'parallel_moment', 'What can you see out of the nearest window right now?', 'text_or_photo'),
    ('para-meal', 'Dinner date from afar', 'Eat at the same time, or at least share the plate.', 'parallel_moment', 'What are you eating today? Share a line or a photo of it.', 'text_or_photo'),
    ('para-walk', 'Same walk', 'A short walk, two places, one moment.', 'parallel_moment', 'Take a five-minute walk. What is one thing you noticed?', 'text_or_photo'),
    ('para-song', 'Same song', 'Listen to the same track at the same time.', 'parallel_moment', 'Pick a song for both of you to play today. What did it make you think of?', 'text'),
    ('para-moon', 'Same moon', 'Wherever you are, it''s the same moon.', 'parallel_moment', 'Look for the moon tonight. What did it look like from where you are?', 'text_or_photo'),
    ('para-desk', 'Where I am', 'A glimpse of your corner of the world.', 'parallel_moment', 'Show or describe the spot where you are sitting right now.', 'text_or_photo'),
    ('para-bedtime', 'Bedtime sync', 'End the day at the same moment.', 'parallel_moment', 'What is the last thing you''ll do before sleep tonight?', 'text'),
    ('para-morning', 'Morning sync', 'Start the day side by side.', 'parallel_moment', 'What did your first ten minutes awake look like today?', 'text'),
    ('para-shoes', 'Where my feet took me', 'A day measured in steps.', 'parallel_moment', 'Where did your feet take you today?', 'text_or_photo'),
    ('para-sound', 'Sound of my day', 'Close your eyes and listen.', 'parallel_moment', 'Stop for ten seconds and listen. What sounds are around you?', 'text'),
    ('para-movie', 'Same movie night', 'Press play at the same time, apart.', 'parallel_moment', 'If we watched one movie together tonight from our two places, what should it be?', 'text'),
    ('para-recipe', 'Same recipe', 'Cook the same dish in two kitchens.', 'parallel_moment', 'What is one simple dish we could both cook this week?', 'text'),
    ('para-sky-photo', 'My sky right now', 'Different skies, same us.', 'parallel_moment', 'Step outside and look up. What is the sky doing where you are?', 'text_or_photo'),
    ('para-object', 'Something that reminds me of you', 'A little object with a big meaning.', 'parallel_moment', 'Find something near you that reminds you of your partner. What is it?', 'text_or_photo'),

    -- Connection
    ('conn-miss', 'What I miss', 'Be specific. It helps.', 'connection', 'What is one specific little thing about your partner you miss today?', 'text'),
    ('conn-love-today', 'Loved you most when', 'A recent moment that made your heart swell.', 'connection', 'When did you feel especially close to your partner this week?', 'text'),
    ('conn-ask', 'Ask me anything', 'One question you''ve always wanted to ask.', 'connection', 'What is a question you''ve never asked your partner but are curious about?', 'text'),
    ('conn-learn', 'Something new about you', 'There''s always more to learn.', 'connection', 'What is something about you your partner might not know yet?', 'text'),
    ('conn-compliment', 'Compliment hour', 'Say the nice thing out loud.', 'connection', 'Give your partner one compliment you haven''t said in a while.', 'text'),
    ('conn-support', 'How can I help', 'Make support concrete.', 'connection', 'What is one thing your partner could do this week that would make you feel supported?', 'text'),
    ('conn-feel-loved', 'What makes me feel loved', 'Teach each other your heart.', 'connection', 'What is a small gesture that always makes you feel loved?', 'text'),
    ('conn-first', 'First impressions', 'Rewind to the start.', 'connection', 'What did you think of your partner the very first time you met or talked?', 'text'),
    ('conn-inside-joke', 'Inside joke', 'The ones nobody else gets.', 'connection', 'What is your favorite inside joke between us, and where did it come from?', 'text'),
    ('conn-hug', 'Next hug', 'Plan it in detail.', 'connection', 'Describe the first hug you want when we next see each other.', 'text'),
    ('conn-countdown', 'Until next time', 'Something to look forward to together.', 'connection', 'What is the first thing you want us to do when we''re together again?', 'text'),
    ('conn-proud-of-you', 'Proud of you', 'Tell them why.', 'connection', 'What is something your partner did recently that you are proud of?', 'text'),
    ('conn-teach', 'Teach me something', 'Share a little expertise.', 'connection', 'What is something you could teach your partner in five minutes?', 'text'),
    ('conn-love-note', 'Tiny love note', 'Two sentences, maximum heart.', 'connection', 'Write your partner a two-sentence love note.', 'text'),
    ('conn-change', 'How you''ve changed me', 'The good kind of change.', 'connection', 'What is one way being with your partner has changed you for the better?', 'text'),

    -- Memory
    ('mem-first-date', 'First date flashback', 'Replay the start of it all.', 'memory', 'What do you remember most about our first date or first long conversation?', 'text'),
    ('mem-photo', 'Favorite photo of us', 'Dig through the camera roll.', 'memory', 'Share a favorite photo of us and the story behind it.', 'text_or_photo'),
    ('mem-laugh', 'Laughed so hard', 'The time you couldn''t stop.', 'memory', 'When did we laugh the hardest together?', 'text'),
    ('mem-trip', 'Best trip moment', 'One scene from a trip together.', 'memory', 'What is one moment from a trip or day out together that you think about often?', 'text'),
    ('mem-knew', 'When I knew', 'The moment it clicked.', 'memory', 'When did you first realize you really liked your partner?', 'text'),
    ('mem-song', 'Our song memory', 'Music that takes you back.', 'memory', 'Is there a song that instantly takes you back to a moment with us? What moment?', 'text'),
    ('mem-food', 'Meal to remember', 'Some meals are about the company.', 'memory', 'What is a meal we shared that you still remember?', 'text'),
    ('mem-childhood', 'Little me', 'A memory from before we met.', 'memory', 'Share a happy memory from your childhood.', 'text'),
    ('mem-message', 'Message I saved', 'Words that stuck with you.', 'memory', 'What is a message or thing your partner said that you still think about?', 'text'),
    ('mem-silly', 'Silliest moment', 'Embarrassing, but make it cute.', 'memory', 'What is the silliest thing we''ve done together?', 'text'),
    ('mem-hard-time', 'We got through it', 'Remember a time you were a team.', 'memory', 'What is a hard moment we got through together, and what helped?', 'text'),
    ('mem-ordinary', 'Ordinary day I loved', 'Not every great day is a big one.', 'memory', 'Describe an ordinary day with us that you loved.', 'text'),
    ('mem-goodbye', 'Hardest goodbye', 'Honor the hard parts of distance.', 'memory', 'What goodbye with your partner was the hardest, and what got you through it?', 'text'),
    ('mem-year-ago', 'A year ago', 'Look back and notice how far you''ve come.', 'memory', 'What were you doing around this time last year? What has changed since?', 'text'),

    -- Grounding
    ('ground-breath', 'Four slow breaths', 'Breathe first, then answer.', 'grounding', 'Take four slow breaths. How do you feel now compared to before?', 'text'),
    ('ground-body', 'Body check', 'Notice where you are holding things.', 'grounding', 'Scan from your head to your toes. Where do you feel tense, and where do you feel relaxed?', 'text'),
    ('ground-texture', 'Something to touch', 'Notice what is under your fingertips.', 'grounding', 'Touch something near you. Describe its texture in a few words.', 'text'),
    ('ground-now', 'Right now', 'Only this moment.', 'grounding', 'Without thinking about later, describe exactly what is happening around you right now.', 'text'),
    ('ground-let-go', 'Let it go', 'Set one thing down for the night.', 'grounding', 'What is one worry you can put down for tonight?', 'text'),
    ('ground-kind', 'Be kind to you', 'Talk to yourself like you''d talk to them.', 'grounding', 'What would you say to your partner if they had the day you had? Say it to yourself.', 'text'),
    ('ground-stretch', 'One stretch', 'Move a little, then check in.', 'grounding', 'Do one long stretch. What did your body need today?', 'text'),
    ('ground-water', 'Water break', 'A small act of care.', 'grounding', 'Drink a glass of water slowly. What is one thing you noticed while you did?', 'text'),
    ('ground-smell', 'Scent of today', 'A sense we forget to use.', 'grounding', 'What is one smell you noticed today?', 'text'),
    ('ground-enough', 'Today was enough', 'Permission to stop.', 'grounding', 'What did you do today that was enough, even if not everything got done?', 'text'),

    -- Playful
    ('play-superpower', 'Superpower swap', 'What would you do with it?', 'playful', 'If you had one superpower for just today, what would it be and how would you use it?', 'text'),
    ('play-movie-us', 'Movie of us', 'Casting call.', 'playful', 'If our relationship were a movie, what would it be called and who would play us?', 'text'),
    ('play-would-rather', 'Would you rather', 'Pick one, defend it.', 'playful', 'Would you rather have breakfast in Paris or dinner in Tokyo with me? Why?', 'text'),
    ('play-desert-island', 'Desert island', 'Three things, plus me.', 'playful', 'Stranded on an island together: what three things are you bringing?', 'text'),
    ('play-pet-name', 'New pet name', 'Invent one on the spot.', 'playful', 'Invent a brand-new nickname for your partner and explain it.', 'text'),
    ('play-drawing', 'Draw me', 'No talent required.', 'playful', 'Draw your partner from memory in 30 seconds and share it.', 'text_or_photo'),
    ('play-emoji-story', 'Emoji story', 'Tell a story with emoji only.', 'playful', 'Tell the story of how we met using only emojis.', 'text'),
    ('play-alter-ego', 'Alter ego', 'Who would you be in another life?', 'playful', 'In an alternate universe, what job would you have and what would your life look like?', 'text'),
    ('play-date-idea', 'Wildest date idea', 'Budget and physics are optional.', 'playful', 'Describe the most over-the-top date you can imagine for us.', 'text'),
    ('play-animal', 'Spirit animal', 'Choose for each other.', 'playful', 'What animal is your partner most like, and why?', 'text'),
    ('play-time-machine', 'Time machine', 'One trip, anywhere in time.', 'playful', 'If we had a time machine for one day, where and when would we go?', 'text'),
    ('play-band', 'Our band', 'Name it, pick the genre.', 'playful', 'If we started a band, what would it be called and what would we play?', 'text'),
    ('play-recipe-us', 'Recipe for us', 'Ingredients for this relationship.', 'playful', 'Write the recipe for us: what are the ingredients and the instructions?', 'text'),
    ('play-headline', 'Front page', 'Today as a newspaper headline.', 'playful', 'Write today''s headline about your life.', 'text'),
    ('play-lottery', 'Lottery day', 'Spend it on paper.', 'playful', 'We just won the lottery. What is the first thing we do?', 'text'),
    ('play-hot-take', 'Hot take', 'A harmless opinion you''ll defend forever.', 'playful', 'What is your most harmless hot take?', 'text'),

    -- Reflection
    ('refl-lesson', 'Lesson of the week', 'What life taught you lately.', 'reflection', 'What is one lesson this week taught you?', 'text'),
    ('refl-change', 'Something I''d change', 'Gentle honesty about the day.', 'reflection', 'If you could redo one moment of today, what would you do differently?', 'text'),
    ('refl-growing', 'Growing in', 'Where you''re stretching.', 'reflection', 'What is something you''re working on getting better at right now?', 'text'),
    ('refl-book', 'Words that stuck', 'A line from something you read or heard.', 'reflection', 'What is a quote, lyric, or line that stuck with you recently?', 'text'),
    ('refl-energy', 'Energy givers', 'Notice what fills you up.', 'reflection', 'What gave you energy this week, and what drained it?', 'text'),
    ('refl-values', 'What matters', 'Back to the big stuff.', 'reflection', 'What is something that matters more to you now than it did a few years ago?', 'text'),
    ('refl-advice', 'Advice I''d give', 'From you, to a friend.', 'reflection', 'What advice would you give a friend going through what you''re going through?', 'text'),
    ('refl-courage', 'Brave moment', 'Courage comes in small sizes.', 'reflection', 'When were you brave recently, even in a small way?', 'text'),
    ('refl-slow', 'Slowing down', 'Notice the pace.', 'reflection', 'What would you do with one extra hour today?', 'text'),
    ('refl-younger', 'Note to younger me', 'A little kindness, backwards in time.', 'reflection', 'What would you tell yourself from five years ago?', 'text'),

    -- Care
    ('care-hope', 'Hope for you', 'Send your partner a wish.', 'care', 'What do you hope your partner''s week feels like?', 'text'),
    ('care-rest', 'Rest prescription', 'Prescribe them something cozy.', 'care', 'Prescribe your partner one cozy thing to do tonight.', 'text'),
    ('care-worry', 'Lighten the load', 'Ask what''s heavy.', 'care', 'Is there anything weighing on you that you''d like to share or hand over for a bit?', 'text'),
    ('care-encourage', 'You''ve got this', 'Encouragement for what''s ahead.', 'care', 'What is something coming up for your partner that you want to cheer them on for?', 'text'),
    ('care-self', 'Self-care check', 'Did you look after yourself today?', 'care', 'What did you do today to take care of yourself? What will you do tomorrow?', 'text'),
    ('care-gesture', 'Little gesture', 'Plan a tiny act of love.', 'care', 'What is a small thing you could do for your partner this week from a distance?', 'text'),
    ('care-sleep', 'Sweet dreams', 'Send them off to sleep.', 'care', 'Describe the dream you hope your partner has tonight.', 'text'),
    ('care-safe', 'Feeling safe', 'What makes you feel at home.', 'care', 'When do you feel the most safe and at ease with your partner?', 'text'),

    -- Dreams
    ('dream-trip', 'Next trip', 'Plan it while you wait.', 'dreams', 'Where should our next trip together be, and what is the first thing we''d do there?', 'text'),
    ('dream-home', 'Our future home', 'Pick one room and describe it.', 'dreams', 'Describe one room in our dream future home.', 'text'),
    ('dream-sunday', 'Future Sunday', 'A normal Sunday, someday.', 'dreams', 'Describe a perfect ordinary Sunday together, five years from now.', 'text'),
    ('dream-bucket', 'Bucket list', 'One thing to do together before we''re old.', 'dreams', 'What is one thing on your bucket list you want to do together?', 'text'),
    ('dream-goal', 'Goal this year', 'Say it out loud so it''s real.', 'dreams', 'What is one personal goal you want to reach this year, and how can your partner help?', 'text'),
    ('dream-tradition', 'New tradition', 'Invent something just for us.', 'dreams', 'What is a tradition you''d love for us to start?', 'text'),
    ('dream-skill', 'Learn together', 'Pick a skill for two.', 'dreams', 'What is a skill or hobby we could learn together?', 'text'),
    ('dream-celebrate', 'Next celebration', 'Plan the next big moment.', 'dreams', 'How do you want to celebrate our next anniversary or milestone?', 'text'),
    ('dream-old', 'Old together', 'Picture us at eighty.', 'dreams', 'What do you imagine we''ll be like as a very old couple?', 'text'),
    ('dream-adventure', 'Big adventure', 'One that scares you a little.', 'dreams', 'What is a big adventure you''d only be brave enough to do with your partner?', 'text')
) as library(slug, title, description, category, prompt, input_type)
on conflict (id) do update
set title = excluded.title,
    description = excluded.description,
    category = excluded.category,
    prompt = excluded.prompt,
    input_type = excluded.input_type,
    is_active = excluded.is_active;

-- The original starter rituals. Upserted here too, so hosted and local always match.
insert into public.ritual_templates (id, title, description, category, prompt, input_type, is_active)
values
  ('10000000-0000-4000-8000-000000000001', 'Same sky check-in', 'A gentle daily check-in for feeling close across distance.', 'connection', 'Look up at the sky for a moment. What does it feel like where you are?', 'text', true),
  ('10000000-0000-4000-8000-000000000002', 'One good thing from today', 'Share one small bright spot from your day.', 'reflection', 'What is one good thing that happened today, even if it was tiny?', 'text', true),
  ('10000000-0000-4000-8000-000000000003', 'Tiny gratitude', 'Name something you appreciate about each other or the day.', 'gratitude', 'What is one tiny thing you feel grateful for right now?', 'text', true),
  ('10000000-0000-4000-8000-000000000004', 'Send a photo from where you are', 'Trade a quiet glimpse of your current world.', 'parallel_moment', 'Send a photo of something near you that tells the story of this moment.', 'text_or_photo', true),
  ('10000000-0000-4000-8000-000000000005', 'A question for tonight', 'Leave a warm question to answer when you both have space.', 'connection', 'What is one question you would like us to answer together tonight?', 'text', true),
  ('10000000-0000-4000-8000-000000000006', 'Memory lane', 'Revisit a shared memory without needing a special occasion.', 'memory', 'What is a small memory of us that made you smile recently?', 'text', true),
  ('10000000-0000-4000-8000-000000000007', 'Tomorrow wish', 'Send a soft wish for your partner''s tomorrow.', 'care', 'What is one thing you hope tomorrow brings for your partner?', 'text', true),
  ('10000000-0000-4000-8000-000000000008', 'Two-minute grounding', 'Pause together with a simple grounding prompt.', 'grounding', 'Name three things you can see, two sounds you can hear, and one feeling in your body.', 'text', true),
  ('10000000-0000-4000-8000-000000000009', 'Parallel coffee/tea moment', 'Make an ordinary drink feel shared from afar.', 'parallel_moment', 'If you are having coffee, tea, or water, share a line or photo from that pause.', 'text_or_photo', true),
  ('10000000-0000-4000-8000-00000000000a', 'Song of the day', 'Share a song that matches your mood or your day.', 'reflection', 'What song fits today for you, and why?', 'text', true),
  ('10000000-0000-4000-8000-00000000000b', 'Daily tiny check-in', 'A simple text-first ritual for sharing where the day finds you.', 'daily_checkin', 'What is one sentence that captures your day right now?', 'text', true),
  ('10000000-0000-4000-8000-00000000000c', 'Mood weather', 'Share the emotional weather of your day without needing to explain everything.', 'daily_checkin', 'If your mood were weather today, what would it be?', 'text', true)
on conflict (id) do update
set title = excluded.title,
    description = excluded.description,
    category = excluded.category,
    prompt = excluded.prompt,
    input_type = excluded.input_type,
    is_active = excluded.is_active;

-- Daily pick: a weekly rhythm of categories, and nothing the couple has had in the last 60 days
-- while the library still has something fresh in that category.
create or replace function public.ensure_daily_ritual(
  p_scheduled_for date default null
)
returns table (
  couple_ritual_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_active_couple_count integer;
  v_active_member_count integer;
  v_scheduled_for date := coalesce(p_scheduled_for, (now() at time zone 'utc')::date);
  v_today_utc date := (now() at time zone 'utc')::date;
  v_template_id uuid;
  v_couple_ritual_id uuid;
  v_day_offset integer;
  v_categories text[];
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if v_scheduled_for < v_today_utc - 7
    or v_scheduled_for > v_today_utc + 7
  then
    raise exception 'Ritual date must be within 7 days of today'
      using errcode = '22008';
  end if;

  select count(*)::integer
  into v_active_couple_count
  from public.couple_members cm
  join public.couples c
    on c.id = cm.couple_id
  where cm.user_id = v_user_id
    and cm.status = 'active'
    and c.status = 'active';

  if v_active_couple_count = 0 then
    raise exception 'Active couple required'
      using errcode = '23514';
  end if;

  if v_active_couple_count > 1 then
    raise exception 'Expected exactly one active couple'
      using errcode = '23514';
  end if;

  select cm.couple_id
  into v_couple_id
  from public.couple_members cm
  join public.couples c
    on c.id = cm.couple_id
  where cm.user_id = v_user_id
    and cm.status = 'active'
    and c.status = 'active'
  limit 1;

  perform 1
  from public.couples c
  where c.id = v_couple_id
  for update;

  select count(*)::integer
  into v_active_member_count
  from public.couple_members cm
  where cm.couple_id = v_couple_id
    and cm.status = 'active';

  if v_active_member_count < 2 then
    raise exception 'Daily rituals require a paired couple'
      using errcode = '23514';
  end if;

  if v_active_member_count > 2 then
    raise exception 'Couple membership exceeded two active partners'
      using errcode = '23514';
  end if;

  select cr.id
  into v_couple_ritual_id
  from public.couple_rituals cr
  where cr.couple_id = v_couple_id
    and cr.scheduled_for = v_scheduled_for;

  if v_couple_ritual_id is not null then
    return query select v_couple_ritual_id;
    return;
  end if;

  v_day_offset := (v_scheduled_for - date '2026-01-01');
  v_categories := case mod(v_day_offset, 7)
    when 0 then array['parallel_moment']
    when 1 then array['daily_checkin', 'reflection']
    when 2 then array['connection']
    when 3 then array['gratitude', 'care']
    when 4 then array['playful']
    when 5 then array['memory', 'dreams']
    else array['grounding', 'daily_checkin', 'care']
  end;

  select rt.id
  into v_template_id
  from public.ritual_templates rt
  where rt.is_active = true
    and rt.input_type in ('text', 'text_or_photo')
  order by
    case when rt.category = any (v_categories) then 0 else 1 end,
    case
      when exists (
        select 1
        from public.couple_rituals recent
        where recent.couple_id = v_couple_id
          and recent.ritual_template_id = rt.id
          and recent.scheduled_for > v_scheduled_for - 60
      ) then 1
      else 0
    end,
    md5(v_couple_id::text || rt.id::text || v_scheduled_for::text),
    rt.id
  limit 1;

  if v_template_id is null then
    raise exception 'No active text ritual templates are available'
      using errcode = '23514';
  end if;

  insert into public.couple_rituals (
    couple_id,
    ritual_template_id,
    scheduled_for,
    status
  )
  values (
    v_couple_id,
    v_template_id,
    v_scheduled_for,
    'scheduled'
  )
  on conflict (couple_id, scheduled_for) do nothing
  returning id into v_couple_ritual_id;

  if v_couple_ritual_id is null then
    select cr.id
    into v_couple_ritual_id
    from public.couple_rituals cr
    where cr.couple_id = v_couple_id
      and cr.scheduled_for = v_scheduled_for;
  end if;

  return query select v_couple_ritual_id;
end;
$$;

revoke all on function public.ensure_daily_ritual(date) from public;
revoke all on function public.ensure_daily_ritual(date) from anon;
grant execute on function public.ensure_daily_ritual(date) to authenticated;
