import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { 
  Plus, 
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Settings2,
  CirclePlus,
  DollarSign
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

const createModifierGroupSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(2, t('validation.nameMinLength', 'Name must be at least 2 characters')),
  description: z.string().optional(),
  selectionType: z.enum(['single', 'multiple']).default('single'),
  isRequired: z.boolean().default(false),
  minSelections: z.coerce.number().min(0).default(0),
  maxSelections: z.coerce.number().min(1).default(1),
  displayOrder: z.coerce.number().default(0),
});

type ModifierGroupFormValues = z.infer<ReturnType<typeof createModifierGroupSchema>>;

const createModifierSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(1, t('validation.nameRequired', 'Name is required')),
  priceAdjustment: z.coerce.number().default(0),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  displayOrder: z.coerce.number().default(0),
});

type ModifierFormValues = z.infer<ReturnType<typeof createModifierSchema>>;

interface ModifierGroupsManagerProps {
  businessId: number;
}

export function ModifierGroupsManager({ businessId }: ModifierGroupsManagerProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [modifiersOpen, setModifiersOpen] = useState(false);
  const [showAddGroupDialog, setShowAddGroupDialog] = useState(false);
  const [showEditGroupDialog, setShowEditGroupDialog] = useState(false);
  const [showDeleteGroupDialog, setShowDeleteGroupDialog] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);
  
  const [showAddModifierDialog, setShowAddModifierDialog] = useState(false);
  const [showEditModifierDialog, setShowEditModifierDialog] = useState(false);
  const [showDeleteModifierDialog, setShowDeleteModifierDialog] = useState(false);
  const [selectedModifier, setSelectedModifier] = useState<any | null>(null);
  const [selectedGroupForModifier, setSelectedGroupForModifier] = useState<any | null>(null);

  const modifierGroupSchema = createModifierGroupSchema(t);
  const groupForm = useForm<ModifierGroupFormValues>({
    resolver: zodResolver(modifierGroupSchema),
    defaultValues: {
      name: '',
      description: '',
      selectionType: 'single',
      isRequired: false,
      minSelections: 0,
      maxSelections: 1,
      displayOrder: 0,
    },
  });

  const modifierSchema = createModifierSchema(t);
  const modifierForm = useForm<ModifierFormValues>({
    resolver: zodResolver(modifierSchema),
    defaultValues: {
      name: '',
      priceAdjustment: 0,
      isDefault: false,
      isAvailable: true,
      displayOrder: 0,
    },
  });

  const { data: modifierGroups = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/business/${businessId}/modifier-groups`],
    enabled: !!businessId,
  });

  const createGroupMutation = useMutation({
    mutationFn: async (data: ModifierGroupFormValues) => {
      return apiRequest('POST', `/api/business/${businessId}/modifier-groups`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowAddGroupDialog(false);
      groupForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.groupCreated', 'Modifier group created successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedCreateGroup', 'Failed to create modifier group'), variant: "destructive" });
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: ModifierGroupFormValues }) => {
      return apiRequest('PATCH', `/api/modifier-groups/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowEditGroupDialog(false);
      setSelectedGroup(null);
      groupForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.groupUpdated', 'Modifier group updated successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedUpdateGroup', 'Failed to update modifier group'), variant: "destructive" });
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/modifier-groups/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowDeleteGroupDialog(false);
      setSelectedGroup(null);
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.groupDeleted', 'Modifier group deleted successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedDeleteGroup', 'Failed to delete modifier group'), variant: "destructive" });
    },
  });

  const createModifierMutation = useMutation({
    mutationFn: async ({ groupId, data }: { groupId: number; data: ModifierFormValues }) => {
      return apiRequest('POST', `/api/modifier-groups/${groupId}/modifiers`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowAddModifierDialog(false);
      setSelectedGroupForModifier(null);
      modifierForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.modifierAdded', 'Modifier added successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedAddModifier', 'Failed to add modifier'), variant: "destructive" });
    },
  });

  const updateModifierMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: ModifierFormValues }) => {
      return apiRequest('PATCH', `/api/modifiers/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowEditModifierDialog(false);
      setSelectedModifier(null);
      modifierForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.modifierUpdated', 'Modifier updated successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedUpdateModifier', 'Failed to update modifier'), variant: "destructive" });
    },
  });

  const deleteModifierMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/modifiers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/modifier-groups`] });
      setShowDeleteModifierDialog(false);
      setSelectedModifier(null);
      toast({ title: t('common.success', 'Success'), description: t('business.modifiers.modifierDeleted', 'Modifier deleted successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.modifiers.failedDeleteModifier', 'Failed to delete modifier'), variant: "destructive" });
    },
  });

  const handleAddGroup = () => {
    groupForm.reset({
      name: '',
      description: '',
      selectionType: 'single',
      isRequired: false,
      minSelections: 0,
      maxSelections: 1,
      displayOrder: modifierGroups.length,
    });
    setShowAddGroupDialog(true);
  };

  const handleEditGroup = (group: any) => {
    setSelectedGroup(group);
    groupForm.reset({
      name: group.name,
      description: group.description || '',
      selectionType: group.selectionType || 'single',
      isRequired: group.isRequired || false,
      minSelections: group.minSelections || 0,
      maxSelections: group.maxSelections || 1,
      displayOrder: group.displayOrder || 0,
    });
    setShowEditGroupDialog(true);
  };

  const handleDeleteGroup = (group: any) => {
    setSelectedGroup(group);
    setShowDeleteGroupDialog(true);
  };

  const handleAddModifier = (group: any) => {
    setSelectedGroupForModifier(group);
    modifierForm.reset({
      name: '',
      priceAdjustment: 0,
      isDefault: false,
      isAvailable: true,
      displayOrder: (group.modifiers?.length || 0),
    });
    setShowAddModifierDialog(true);
  };

  const handleEditModifier = (modifier: any, group: any) => {
    setSelectedModifier(modifier);
    setSelectedGroupForModifier(group);
    modifierForm.reset({
      name: modifier.name,
      priceAdjustment: modifier.priceAdjustment || 0,
      isDefault: modifier.isDefault || false,
      isAvailable: modifier.isAvailable !== false,
      displayOrder: modifier.displayOrder || 0,
    });
    setShowEditModifierDialog(true);
  };

  const handleDeleteModifier = (modifier: any) => {
    setSelectedModifier(modifier);
    setShowDeleteModifierDialog(true);
  };

  return (
    <>
      <Card>
        <Collapsible open={modifiersOpen} onOpenChange={setModifiersOpen}>
          <CardHeader className="pb-3">
            <CollapsibleTrigger asChild>
              <div className="flex items-center justify-between cursor-pointer">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Settings2 className="h-5 w-5" />
                    {t('business.modifiers.modifierGroups', 'Modifier Groups')}
                  </CardTitle>
                  <CardDescription>{t('business.modifiers.addOnsDescription', 'Add-ons and customizations for menu items')}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{modifierGroups.length} {t('business.modifiers.groups', 'groups')}</Badge>
                  {modifiersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <div className="flex justify-between items-center mb-4">
                <p className="text-sm text-muted-foreground">
                  {t('business.modifiers.createOptionsDesc', 'Create options like sizes, toppings, or sides')}
                </p>
                <Button size="sm" onClick={handleAddGroup}>
                  <Plus className="h-4 w-4 mr-2" />
                  {t('business.modifiers.addGroup', 'Add Group')}
                </Button>
              </div>
              
              {isLoading ? (
                <p className="text-sm text-muted-foreground text-center py-4">{t('common.loading', 'Loading...')}</p>
              ) : modifierGroups.length === 0 ? (
                <div className="text-center py-8 border-2 border-dashed rounded-lg">
                  <Settings2 className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground mb-2">{t('business.modifiers.noGroupsYet', 'No modifier groups yet')}</p>
                  <p className="text-xs text-muted-foreground mb-4">
                    {t('business.modifiers.createGroupsExample', 'Create groups like "Size", "Toppings", or "Sides"')}
                  </p>
                  <Button variant="outline" size="sm" onClick={handleAddGroup}>
                    <Plus className="h-4 w-4 mr-2" />
                    {t('business.modifiers.createFirstGroup', 'Create First Group')}
                  </Button>
                </div>
              ) : (
                <Accordion type="multiple" className="space-y-2">
                  {modifierGroups.map((group) => (
                    <AccordionItem key={group.id} value={`group-${group.id}`} className="border rounded-lg px-3">
                      <AccordionTrigger className="py-3 hover:no-underline">
                        <div className="flex items-center gap-3 flex-1">
                          <GripVertical className="h-4 w-4 text-muted-foreground" />
                          <div className="text-left">
                            <p className="font-medium">{group.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {group.selectionType === 'single' ? t('business.modifiers.chooseOne', 'Choose one') : t('business.modifiers.chooseMultiple', 'Choose multiple')}
                              {group.isRequired && ` • ${t('business.modifiers.required', 'Required')}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mr-2">
                          <Badge variant="secondary" className="text-xs">
                            {group.modifiers?.length || 0} {t('business.modifiers.options', 'options')}
                          </Badge>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); handleEditGroup(group); }}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); handleDeleteGroup(group); }}
                          >
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-3">
                        <div className="space-y-2 mt-2">
                          {(group.modifiers || []).length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-3">
                              {t('business.modifiers.noOptionsYet', 'No options yet. Add some!')}
                            </p>
                          ) : (
                            (group.modifiers || []).map((modifier: any) => (
                              <div 
                                key={modifier.id}
                                className="flex items-center justify-between p-2 rounded bg-muted/30"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-sm">{modifier.name}</span>
                                  {modifier.priceAdjustment > 0 && (
                                    <Badge variant="outline" className="text-xs">
                                      +${modifier.priceAdjustment.toFixed(2)}
                                    </Badge>
                                  )}
                                  {modifier.priceAdjustment < 0 && (
                                    <Badge variant="outline" className="text-xs text-green-600">
                                      -${Math.abs(modifier.priceAdjustment).toFixed(2)}
                                    </Badge>
                                  )}
                                  {modifier.isDefault && (
                                    <Badge className="text-xs">{t('business.modifiers.default', 'Default')}</Badge>
                                  )}
                                  {!modifier.isAvailable && (
                                    <Badge variant="secondary" className="text-xs">{t('business.modifiers.unavailable', 'Unavailable')}</Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6"
                                    onClick={() => handleEditModifier(modifier, group)}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6"
                                    onClick={() => handleDeleteModifier(modifier)}
                                  >
                                    <Trash2 className="h-3 w-3 text-destructive" />
                                  </Button>
                                </div>
                              </div>
                            ))
                          )}
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="w-full mt-2"
                            onClick={() => handleAddModifier(group)}
                          >
                            <CirclePlus className="h-4 w-4 mr-2" />
                            {t('business.modifiers.addOption', 'Add Option')}
                          </Button>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      <Dialog open={showAddGroupDialog} onOpenChange={setShowAddGroupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.addModifierGroup', 'Add Modifier Group')}</DialogTitle>
            <DialogDescription>
              {t('business.modifiers.createGroupDesc', 'Create a group of options customers can choose from')}
            </DialogDescription>
          </DialogHeader>
          <Form {...groupForm}>
            <form onSubmit={groupForm.handleSubmit((data) => createGroupMutation.mutate(data))} className="space-y-4">
              <FormField
                control={groupForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.groupName', 'Group Name')} *</FormLabel>
                    <FormControl>
                      <Input placeholder={t('business.modifiers.groupNamePlaceholder', 'e.g., Size, Toppings, Sides')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.descriptionLabel', 'Description')}</FormLabel>
                    <FormControl>
                      <Input placeholder={t('business.modifiers.optionalDescription', 'Optional description')} {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="selectionType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.selectionType', 'Selection Type')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="single">{t('business.modifiers.singleChoice', 'Single choice (choose one)')}</SelectItem>
                        <SelectItem value="multiple">{t('business.modifiers.multipleChoices', 'Multiple choices (choose many)')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs">
                      {t('business.modifiers.selectionTypeDesc', 'Single: customer picks one option. Multiple: customer can pick several.')}
                    </FormDescription>
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="isRequired"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>{t('business.modifiers.required', 'Required')}</FormLabel>
                      <FormDescription className="text-xs">{t('business.modifiers.customerMustSelect', 'Customer must make a selection')}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              {groupForm.watch('selectionType') === 'multiple' && (
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={groupForm.control}
                    name="minSelections"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('business.modifiers.minSelections', 'Min Selections')}</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={groupForm.control}
                    name="maxSelections"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('business.modifiers.maxSelections', 'Max Selections')}</FormLabel>
                        <FormControl>
                          <Input type="number" min="1" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowAddGroupDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={createGroupMutation.isPending}>
                  {createGroupMutation.isPending ? t('common.creating', 'Creating...') : t('business.modifiers.createGroup', 'Create Group')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditGroupDialog} onOpenChange={setShowEditGroupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.editModifierGroup', 'Edit Modifier Group')}</DialogTitle>
            <DialogDescription>
              {t('business.modifiers.updateGroupSettings', 'Update the group settings')}
            </DialogDescription>
          </DialogHeader>
          <Form {...groupForm}>
            <form onSubmit={groupForm.handleSubmit((data) => updateGroupMutation.mutate({ id: selectedGroup?.id, data }))} className="space-y-4">
              <FormField
                control={groupForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.groupName', 'Group Name')} *</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.descriptionLabel', 'Description')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="selectionType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.selectionType', 'Selection Type')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="single">{t('business.modifiers.singleChoice', 'Single choice (choose one)')}</SelectItem>
                        <SelectItem value="multiple">{t('business.modifiers.multipleChoices', 'Multiple choices (choose many)')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
              <FormField
                control={groupForm.control}
                name="isRequired"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>{t('business.modifiers.required', 'Required')}</FormLabel>
                      <FormDescription className="text-xs">{t('business.modifiers.customerMustSelect', 'Customer must make a selection')}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowEditGroupDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={updateGroupMutation.isPending}>
                  {updateGroupMutation.isPending ? t('common.saving', 'Saving...') : t('business.management.saveChanges', 'Save Changes')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteGroupDialog} onOpenChange={setShowDeleteGroupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.deleteModifierGroup', 'Delete Modifier Group')}</DialogTitle>
            <DialogDescription>
              {t('business.modifiers.confirmDeleteGroup', 'Are you sure you want to delete this group? This will also remove all its options.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteGroupDialog(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteGroupMutation.mutate(selectedGroup?.id)}
              disabled={deleteGroupMutation.isPending}
            >
              {deleteGroupMutation.isPending ? t('common.deleting', 'Deleting...') : t('common.delete', 'Delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddModifierDialog} onOpenChange={setShowAddModifierDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.addOptionTo', 'Add Option to')} {selectedGroupForModifier?.name}</DialogTitle>
            <DialogDescription>
              {t('business.modifiers.addNewChoice', 'Add a new choice for customers')}
            </DialogDescription>
          </DialogHeader>
          <Form {...modifierForm}>
            <form onSubmit={modifierForm.handleSubmit((data) => createModifierMutation.mutate({ groupId: selectedGroupForModifier?.id, data }))} className="space-y-4">
              <FormField
                control={modifierForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.optionName', 'Option Name')} *</FormLabel>
                    <FormControl>
                      <Input placeholder={t('business.modifiers.optionNamePlaceholder', 'e.g., Small, Extra Cheese, Fries')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={modifierForm.control}
                name="priceAdjustment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.priceAdjustment', 'Price Adjustment ($)')}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input 
                          type="number" 
                          step="0.01" 
                          className="pl-8"
                          placeholder="0.00"
                          {...field} 
                        />
                      </div>
                    </FormControl>
                    <FormDescription className="text-xs">
                      {t('business.modifiers.priceAdjustmentDesc', 'Use positive for extra cost, negative for discount, 0 for no change')}
                    </FormDescription>
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={modifierForm.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">{t('business.modifiers.default', 'Default')}</FormLabel>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={modifierForm.control}
                  name="isAvailable"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">{t('business.modifiers.available', 'Available')}</FormLabel>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowAddModifierDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={createModifierMutation.isPending}>
                  {createModifierMutation.isPending ? t('common.adding', 'Adding...') : t('business.modifiers.addOption', 'Add Option')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditModifierDialog} onOpenChange={setShowEditModifierDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.editOption', 'Edit Option')}</DialogTitle>
          </DialogHeader>
          <Form {...modifierForm}>
            <form onSubmit={modifierForm.handleSubmit((data) => updateModifierMutation.mutate({ id: selectedModifier?.id, data }))} className="space-y-4">
              <FormField
                control={modifierForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.optionName', 'Option Name')} *</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={modifierForm.control}
                name="priceAdjustment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.modifiers.priceAdjustment', 'Price Adjustment ($)')}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input type="number" step="0.01" className="pl-8" {...field} />
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={modifierForm.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">{t('business.modifiers.default', 'Default')}</FormLabel>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={modifierForm.control}
                  name="isAvailable"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">{t('business.modifiers.available', 'Available')}</FormLabel>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowEditModifierDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={updateModifierMutation.isPending}>
                  {updateModifierMutation.isPending ? t('common.saving', 'Saving...') : t('business.management.saveChanges', 'Save Changes')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteModifierDialog} onOpenChange={setShowDeleteModifierDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.modifiers.deleteOption', 'Delete Option')}</DialogTitle>
            <DialogDescription>
              {t('business.modifiers.confirmDeleteOption', 'Are you sure you want to delete this option?')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModifierDialog(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteModifierMutation.mutate(selectedModifier?.id)}
              disabled={deleteModifierMutation.isPending}
            >
              {deleteModifierMutation.isPending ? t('common.deleting', 'Deleting...') : t('common.delete', 'Delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
