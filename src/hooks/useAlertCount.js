import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { fetchOrganizationCampus } from '../lib/organizationData';

export function useAlertCount(userId, organizationId) {
  const [activeAlertCount, setActiveAlertCount] = useState(0);

  useEffect(() => {
    if (!userId || !organizationId) {
      return;
    }

    const fetchAlertCount = async () => {
      try {
        const { rooms } = await fetchOrganizationCampus(organizationId);
        const roomIds = rooms.map((room) => room.id);
        if (!roomIds.length) {
          setActiveAlertCount(0);
          return;
        }

        const { count, error } = await supabase
          .from('alerts')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId)
          .eq('status', 'active')
          .in('room_id', roomIds);
        if (error) throw error;
        setActiveAlertCount(count || 0);
      } catch (error) {
        console.error('Failed to fetch organization alert count:', error);
      }
    };

    fetchAlertCount();

    const channel = supabase
      .channel(`app-shell-alerts-${organizationId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'alerts' },
        fetchAlertCount
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, organizationId]);

  return activeAlertCount;
}