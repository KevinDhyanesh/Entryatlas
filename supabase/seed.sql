-- Fictional directory records for local development and tests.
-- Loaded by `supabase db reset` and scripts/test-db.sh after the migrations.
-- All access observations start unknown.

insert into public.buildings (id, name, description, area, image_path, icon) values
  ('north-library', 'North Library', 'Library and study spaces', 'North Quad · fictional campus', '/images/north-library.jpg', 'library'),
  ('arts-hall', 'Arts Hall', 'Classrooms, studios, and event spaces', 'Garden Walk · fictional campus', '/images/arts-hall.jpg', 'arts'),
  ('student-union', 'Student Union', 'Dining, student services, and gathering spaces', 'East Lawn · fictional campus', '/images/student-union.jpg', 'students'),
  ('science-center', 'Science Center', 'Teaching labs and classrooms', 'West Quad · fictional campus', '/images/science-center.jpg', 'science'),
  ('health-center', 'Campus Health Center', 'Student health and wellness services', 'South Walk · fictional campus', '/images/health-center.jpg', 'health'),
  ('cedar-commons', 'Cedar Commons', 'Dining and shared campus spaces', 'Central Green · fictional campus', '/images/cedar-commons.jpg', 'dining'),
  ('west-auditorium', 'West Auditorium', 'Lectures, performances, and campus events', 'Ridge Court · fictional campus', '/images/west-auditorium.jpg', 'theater'),
  ('east-residence', 'East Residence Hall', 'Student housing and shared facilities', 'Harbor Walk · fictional campus', '/images/east-residence.jpg', 'residence'),
  ('athletics-pavilion', 'Athletics Pavilion', 'Sports, fitness, and recreation', 'North Field · fictional campus', '/images/athletics-pavilion.jpg', 'athletics'),
  ('student-services', 'Student Services Center', 'Admissions and student support', 'Garden Walk · fictional campus', '/images/student-services.jpg', 'services')
on conflict (id) do nothing;

insert into public.entrances (id, building_id, label, location_description) values
  ('north-library-main', 'north-library', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('arts-hall-main', 'arts-hall', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('student-union-main', 'student-union', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('science-center-main', 'science-center', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('health-center-main', 'health-center', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('cedar-commons-main', 'cedar-commons', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('west-auditorium-main', 'west-auditorium', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('east-residence-main', 'east-residence', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('athletics-pavilion-main', 'athletics-pavilion', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.'),
  ('student-services-main', 'student-services', 'Main entrance', 'Fictional demo entrance; details have not been surveyed.')
on conflict (id) do nothing;

insert into public.entrance_features (entrance_id, feature_key, feature_label, display_order)
select entrances.id, features.feature_key, features.feature_label, features.display_order
from public.entrances as entrances
cross join (values
  ('step-free-access', 'Step-free access', 1),
  ('steps-or-raised-threshold', 'Steps or raised threshold', 2),
  ('handrails', 'Handrails', 3),
  ('lift-access', 'Lift access', 4),
  ('accessible-toilet', 'Accessible toilet', 5),
  ('tactile-wayfinding', 'Tactile wayfinding', 6),
  ('audio-information', 'Audio information', 7),
  ('ramp', 'Ramp', 8),
  ('automatic-door', 'Automatic door', 9)
) as features(feature_key, feature_label, display_order)
on conflict (entrance_id, feature_key) do nothing;
