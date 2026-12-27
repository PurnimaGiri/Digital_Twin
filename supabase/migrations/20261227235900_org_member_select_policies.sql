CREATE OR REPLACE FUNCTION public.campustwin_current_user_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT profile.organization_id
  FROM public.user_profiles AS profile
  WHERE profile.id = (SELECT auth.uid())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.campustwin_current_user_organization_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.campustwin_current_user_organization_id() TO authenticated;

ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Floors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE
  public.buildings,
  public."Floors",
  public."Rooms",
  public.alerts,
  public.recommendations
TO authenticated;

DROP POLICY IF EXISTS "campustwin org members select buildings" ON public.buildings;
CREATE POLICY "campustwin org members select buildings"
ON public.buildings
FOR SELECT
TO authenticated
USING (
  organization_id = (SELECT public.campustwin_current_user_organization_id())
);

DROP POLICY IF EXISTS "campustwin org members select floors" ON public."Floors";
CREATE POLICY "campustwin org members select floors"
ON public."Floors"
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.buildings AS building
    WHERE building.id = public."Floors".building_id
      AND building.organization_id = (SELECT public.campustwin_current_user_organization_id())
  )
);

DROP POLICY IF EXISTS "campustwin org members select rooms" ON public."Rooms";
CREATE POLICY "campustwin org members select rooms"
ON public."Rooms"
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public."Floors" AS floor
    JOIN public.buildings AS building ON building.id = floor.building_id
    WHERE floor.id = public."Rooms".floor_id
      AND building.organization_id = (SELECT public.campustwin_current_user_organization_id())
  )
);

DROP POLICY IF EXISTS "campustwin org members select alerts" ON public.alerts;
CREATE POLICY "campustwin org members select alerts"
ON public.alerts
FOR SELECT
TO authenticated
USING (
  organization_id = (SELECT public.campustwin_current_user_organization_id())
);

DROP POLICY IF EXISTS "campustwin org members select recommendations" ON public.recommendations;
CREATE POLICY "campustwin org members select recommendations"
ON public.recommendations
FOR SELECT
TO authenticated
USING (
  organization_id = (SELECT public.campustwin_current_user_organization_id())
);
