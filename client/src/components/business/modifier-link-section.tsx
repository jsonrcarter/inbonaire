import { Switch } from '@/components/ui/switch';
import { FormLabel } from '@/components/ui/form';
import { Link2, Loader2, AlertCircle } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';
import { useModifierLinks, type ModifierGroupWithModifiers } from '@/hooks/use-modifier-links';

interface ModifierLinkSectionProps {
  businessId: number | undefined;
  menuItemId: number | undefined;
  enabled: boolean;
}

export function ModifierLinkSection({ businessId, menuItemId, enabled }: ModifierLinkSectionProps) {
  const { t } = useLanguage();
  const {
    allModifierGroups,
    itemModifierLinks,
    isLoading,
    error,
    linkModifier,
    unlinkModifier,
    isLinking,
  } = useModifierLinks(businessId, menuItemId, enabled);

  if (!enabled || !menuItemId) return null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4 border rounded-lg border-dashed">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        <span className="text-xs text-muted-foreground">{t('common.loading', 'Loading...')}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 py-3 px-4 border rounded-lg border-destructive/50 bg-destructive/5">
        <AlertCircle className="h-4 w-4 text-destructive" />
        <p className="text-xs text-destructive">{t('business.menu.modifierLinkError', 'Could not load modifier groups. Please try again.')}</p>
      </div>
    );
  }

  if (allModifierGroups.length === 0) {
    return (
      <div className="text-center py-3 border rounded-lg border-dashed">
        <p className="text-xs text-muted-foreground">
          {t('business.menu.noModifierGroupsYet', 'No modifier groups created yet. Create them in the Modifier Groups section to link add-ons to this item.')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
      <FormLabel className="text-base font-semibold flex items-center gap-2">
        <Link2 className="h-4 w-4" />
        {t('business.menu.modifierGroups', 'Modifier Groups')}
      </FormLabel>
      <p className="text-xs text-muted-foreground">
        {t('business.menu.modifierGroupsDesc', 'Attach modifier groups (e.g. Size, Toppings) to this item. These will appear in the POS when ordering.')}
      </p>
      <div className="space-y-2">
        {allModifierGroups.map((group: ModifierGroupWithModifiers) => {
          const isLinked = itemModifierLinks.some((l: ModifierGroupWithModifiers) => l.id === group.id);
          return (
            <div key={group.id} className="flex items-center justify-between p-2 rounded border bg-background">
              <div className="flex-1">
                <span className="text-sm font-medium">{group.name}</span>
                <span className="text-xs text-muted-foreground ml-2">
                  ({group.selectionType === 'single' ? t('business.modifiers.chooseOne', 'Choose one') : t('business.modifiers.chooseMultiple', 'Choose multiple')}
                  {group.isRequired && ` • ${t('business.modifiers.required', 'Required')}`})
                </span>
                {group.modifiers?.length > 0 && (
                  <span className="text-xs text-muted-foreground ml-1">
                    — {group.modifiers.map((m) => m.name).join(', ')}
                  </span>
                )}
              </div>
              <Switch
                checked={isLinked}
                onCheckedChange={(checked) => {
                  if (checked) {
                    linkModifier({ menuItemId: menuItemId!, modifierGroupId: group.id });
                  } else {
                    unlinkModifier({ menuItemId: menuItemId!, groupId: group.id });
                  }
                }}
                disabled={isLinking}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
