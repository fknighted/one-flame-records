-- Optional public event artwork; existing events and access policies are unchanged.
ALTER TABLE public.events
  ADD COLUMN image_url text,
  ADD COLUMN image_alt text;
