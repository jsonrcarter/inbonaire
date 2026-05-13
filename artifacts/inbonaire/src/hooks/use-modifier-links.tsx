import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import type { ModifierGroup, Modifier } from '@shared/schema';

export type ModifierGroupWithModifiers = ModifierGroup & { modifiers: Modifier[] };

export function useModifierLinks(businessId: number | undefined, menuItemId: number | undefined, enabled: boolean) {
  const { toast } = useToast();
  const { t } = useLanguage();

  const allModifierGroupsQuery = useQuery<ModifierGroupWithModifiers[]>({
    queryKey: [`/api/business/${businessId}/modifier-groups`],
    enabled: !!businessId && enabled,
  });

  const itemModifierLinksQuery = useQuery<ModifierGroupWithModifiers[]>({
    queryKey: ['/api/menu-items', menuItemId, 'modifier-groups'],
    queryFn: async () => {
      if (!menuItemId) return [];
      const res = await fetch(`/api/menu-items/${menuItemId}/modifier-groups`, { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`Failed to fetch modifier links (${res.status})`);
      }
      return res.json();
    },
    enabled: !!menuItemId && enabled,
  });

  const linkModifierMutation = useMutation({
    mutationFn: async ({ menuItemId, modifierGroupId }: { menuItemId: number; modifierGroupId: number }) => {
      return apiRequest('POST', `/api/menu-items/${menuItemId}/modifier-groups`, { modifierGroupId });
    },
    onSuccess: () => {
      itemModifierLinksQuery.refetch();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.modifierLinked', 'Modifier group linked') });
    },
    onError: (error: Error) => {
      toast({ title: t('common.error', 'Error'), description: error.message || 'Failed to link modifier group', variant: "destructive" });
    },
  });

  const unlinkModifierMutation = useMutation({
    mutationFn: async ({ menuItemId, groupId }: { menuItemId: number; groupId: number }) => {
      return apiRequest('DELETE', `/api/menu-items/${menuItemId}/modifier-groups/${groupId}`);
    },
    onSuccess: () => {
      itemModifierLinksQuery.refetch();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.modifierUnlinked', 'Modifier group removed') });
    },
    onError: (error: Error) => {
      toast({ title: t('common.error', 'Error'), description: error.message || 'Failed to unlink modifier group', variant: "destructive" });
    },
  });

  return {
    allModifierGroups: allModifierGroupsQuery.data ?? [],
    itemModifierLinks: itemModifierLinksQuery.data ?? [],
    isLoading: allModifierGroupsQuery.isLoading || itemModifierLinksQuery.isLoading,
    error: allModifierGroupsQuery.error || itemModifierLinksQuery.error,
    linkModifier: linkModifierMutation.mutate,
    unlinkModifier: unlinkModifierMutation.mutate,
    isLinking: linkModifierMutation.isPending || unlinkModifierMutation.isPending,
  };
}
