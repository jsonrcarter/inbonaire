import { useState, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Camera, Loader2 } from "lucide-react";
import { InventoryItem } from "@/types/inventory";
import { useLanguage } from "@/hooks/use-language";

// Form validation schema factory
const createFormSchema = (t: (key: string, defaultValue: string) => string) => z.object({
  name: z.string().min(1, t('business.inventory.validation.nameRequired', 'Name is required')),
  category: z.string().min(1, t('business.inventory.validation.categoryRequired', 'Category is required')),
  currentStock: z.coerce.number().int().min(0, t('business.inventory.validation.stockPositive', 'Stock must be a positive number')),
  minStockThreshold: z.coerce.number().int().min(0, t('business.inventory.validation.thresholdPositive', 'Threshold must be a positive number')),
  supplier: z.string().optional(),
  price: z.coerce.number().min(0, t('business.inventory.validation.pricePositive', 'Price must be a positive number')).optional(),
  barcode: z.string().optional(),
  sku: z.string().optional(),
  notes: z.string().optional(),
});

const formSchema = createFormSchema((key, defaultValue) => defaultValue);

interface InventoryItemFormProps {
  initialData?: InventoryItem | null;
  onSubmit: (data: z.infer<typeof formSchema>) => void;
  onScanBarcode: () => void;
  onCancel?: () => void;
  isSubmitting: boolean;
}

export const InventoryItemForm = ({
  initialData,
  onSubmit,
  onScanBarcode,
  onCancel,
  isSubmitting
}: InventoryItemFormProps) => {
  const { t } = useLanguage();
  const localizedSchema = useMemo(() => createFormSchema(t), [t]);
  // Set up form with react-hook-form and zod validation
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(localizedSchema),
    defaultValues: {
      name: initialData?.name || "",
      category: initialData?.category || "OTHER",
      currentStock: initialData?.currentStock || 0,
      minStockThreshold: initialData?.minStockThreshold || 5,
      supplier: initialData?.supplier || "",
      price: initialData?.price || undefined,
      barcode: initialData?.barcode || "",
      sku: initialData?.sku || "",
      notes: initialData?.notes || "",
    },
  });

  // Handle form submission
  const handleSubmit = (values: z.infer<typeof formSchema>) => {
    onSubmit(values);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('inventory.itemName', 'Item Name')}*</FormLabel>
              <FormControl>
                <Input placeholder={t('inventory.enterItemName', 'Enter item name')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.category', 'Category')}*</FormLabel>
                <Select 
                  onValueChange={field.onChange} 
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t('inventory.selectCategory', 'Select category')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="COFFEE">{t('inventory.categories.coffee', 'Coffee')}</SelectItem>
                    <SelectItem value="BEVERAGES">{t('inventory.categories.beverages', 'Beverages')}</SelectItem>
                    <SelectItem value="FOOD">{t('inventory.categories.food', 'Food')}</SelectItem>
                    <SelectItem value="MERCHANDISE">{t('inventory.categories.merchandise', 'Merchandise')}</SelectItem>
                    <SelectItem value="CLEANING">{t('inventory.categories.cleaning', 'Cleaning')}</SelectItem>
                    <SelectItem value="OFFICE">{t('inventory.categories.office', 'Office')}</SelectItem>
                    <SelectItem value="INGREDIENTS">{t('inventory.categories.ingredients', 'Ingredients')}</SelectItem>
                    <SelectItem value="EQUIPMENT">{t('inventory.categories.equipment', 'Equipment')}</SelectItem>
                    <SelectItem value="PACKAGING">{t('inventory.categories.packaging', 'Packaging')}</SelectItem>
                    <SelectItem value="OTHER">{t('inventory.categories.other', 'Other')}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="supplier"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.supplier', 'Supplier')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('inventory.supplierName', 'Supplier name')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="currentStock"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.currentStock', 'Current Stock')}*</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="minStockThreshold"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.lowStockThreshold', 'Low Stock Threshold')}*</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    placeholder="5"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.price', 'Price')}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="0.00"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="sku"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inventory.sku', 'SKU')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('inventory.sku', 'SKU')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="barcode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('inventory.barcode', 'Barcode')}</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input placeholder={t('inventory.barcode', 'Barcode')} {...field} />
                </FormControl>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={onScanBarcode}
                >
                  <Camera className="h-4 w-4" />
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('inventory.notes', 'Notes')}</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder={t('inventory.notesPlaceholder', 'Add any additional notes here...')} 
                  className="min-h-20"
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end space-x-2 pt-4">
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {initialData ? t('inventory.updateItem', 'Update Item') : t('inventory.addItem', 'Add Item')}
          </Button>
        </div>
      </form>
    </Form>
  );
};