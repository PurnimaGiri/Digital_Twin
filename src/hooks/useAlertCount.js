import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useAlertCount(userId, organizationId) {
  const [activeAlertCount, setActiveAlertCount] = useState(0);

  useEffect(() => {
    if (!userId || !organizationId) {
      return;
    }

    const fetchAlertCount = async () => {
      try {
        const { count, error } = await supabase
          .from('alerts')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organizationId)
          .eq('status', 'active');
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