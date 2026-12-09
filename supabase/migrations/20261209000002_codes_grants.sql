-- Read access for the QR code tables, same reason as 20261209000001_table_grants.sql:
-- the project does not grant table privileges to API roles by default. RLS policies
-- still decide which rows each user sees. anon gets nothing.

grant select on
  public.qr_codes,
  public.game_codes,
  public.game_code_notes
to authenticated;
