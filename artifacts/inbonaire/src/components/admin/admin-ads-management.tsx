import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Megaphone, Zap, Wallet, Shield, Trash2, Plus, Loader2, Coffee, Calendar, Map, Car, DollarSign, Key, BarChart3, Settings2, Save, CheckCircle
} from "lucide-react";
import { format } from "date-fns";
import { RentalUploadForm } from "@/components/business/rental-upload-form";

function DeleteButton({ onConfirm, isPending, label }: { onConfirm: () => void; isPending: boolean; label: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
          <AlertDialogDescription>This will permanently remove this {label.toLowerCase()} from the platform.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isPending} className="bg-red-600 hover:bg-red-700">
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <TableRow>
      <TableCell colSpan={99} className="text-center py-10 text-muted-foreground">No {label} found.</TableCell>
    </TableRow>
  );
}

function LoadingRows() {
  return (
    <>{[...Array(5)].map((_, i) => (
      <TableRow key={i}>
        <TableCell colSpan={99}><Skeleton className="h-8 w-full" /></TableCell>
      </TableRow>
    ))}</>
  );
}

export function AdminAdsManagement() {
  const { toast } = useToast();
  const [selectedBusinessId, setSelectedBusinessId] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [addRentalOpen, setAddRentalOpen] = useState(false);
  const [rentalBusinessId, setRentalBusinessId] = useState("");

  const { data: stats, isLoading: statsLoading } = useQuery<{
    activeAds: number; activeDeals: number; totalCreditsDistributed: string; premiumBusinessCount: number;
    totalAdRevenue: string; bannerRevenue: string; dealRevenue: string; tourListingRevenue: string; rentalAccessRevenue: string; rentalAccessAccounts: number;
  }>({ queryKey: ['/api/admin/ads/stats'] });

  const { data: activeAds = [], isLoading: adsLoading } = useQuery<any[]>({ queryKey: ['/api/admin/ads'] });
  const { data: allDeals = [], isLoading: dealsLoading } = useQuery<any[]>({ queryKey: ['/api/admin/deals'] });
  const { data: happyHours = [], isLoading: hhLoading } = useQuery<any[]>({ queryKey: ['/api/admin/happy-hours'] });
  const { data: allEvents = [], isLoading: eventsLoading } = useQuery<any[]>({ queryKey: ['/api/admin/events'] });
  const { data: tourListings = [], isLoading: toursLoading } = useQuery<any[]>({ queryKey: ['/api/admin/tour-listings'] });
  const { data: rentalListings = [], isLoading: rentalsLoading } = useQuery<any[]>({ queryKey: ['/api/admin/rental-listings'] });
  const { data: businesses = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => Array.isArray(data) ? data : (data?.businesses ?? []),
  });

  const rentalBusinesses = businesses.filter((b: any) => b.businessType === 'RENTAL' || b.business_type === 'RENTAL');

  const { data: pricingConfig } = useQuery<{
    specialOfferDaily: string; specialOfferFlat30: string;
    promotionalBanner30: string; tourListing: string; rentalAccess: string;
  }>({ queryKey: ['/api/admin/pricing-config'] });

  const sendCreditsMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/admin/credits/send', data),
    onSuccess: () => {
      toast({ title: 'Credits sent successfully' });
      setSelectedBusinessId(""); setCreditAmount(""); setCreditReason("");
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
    },
    onError: (e: any) => toast({ title: 'Failed to send credits', description: e.message, variant: 'destructive' }),
  });

  const broadcastCreditsMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/admin/credits/broadcast', data),
    onSuccess: () => {
      toast({ title: 'Credits broadcasted to all businesses' });
      setCreditAmount(""); setCreditReason("");
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
    },
    onError: (e: any) => toast({ title: 'Failed to broadcast credits', description: e.message, variant: 'destructive' }),
  });

  const deleteAdMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/ads/${id}`),
    onSuccess: () => { toast({ title: 'Advertisement deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/ads'] }); },
    onError: () => toast({ title: 'Failed to delete ad', variant: 'destructive' }),
  });

  const deleteDealMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/deals/${id}`),
    onSuccess: () => { toast({ title: 'Special offer deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/deals'] }); },
    onError: () => toast({ title: 'Failed to delete deal', variant: 'destructive' }),
  });

  const deleteHHMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/happy-hours/${id}`),
    onSuccess: () => { toast({ title: 'Happy hour deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/happy-hours'] }); },
    onError: () => toast({ title: 'Failed to delete happy hour', variant: 'destructive' }),
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/events/${id}`),
    onSuccess: () => { toast({ title: 'Event deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/events'] }); },
    onError: () => toast({ title: 'Failed to delete event', variant: 'destructive' }),
  });

  const deleteTourMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/tour-listings/${id}`),
    onSuccess: () => { toast({ title: 'Tour listing deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] }); },
    onError: () => toast({ title: 'Failed to delete tour listing', variant: 'destructive' }),
  });

  const deleteRentalMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/rental-listings/${id}`),
    onSuccess: () => { toast({ title: 'Rental listing deleted' }); queryClient.invalidateQueries({ queryKey: ['/api/admin/rental-listings'] }); },
    onError: () => toast({ title: 'Failed to delete rental listing', variant: 'destructive' }),
  });

  const statCards = [
    { label: 'Active Promo Banners', value: stats?.activeAds || 0, icon: Megaphone },
    { label: 'Active Special Offers', value: stats?.activeDeals || 0, icon: Zap },
    { label: 'Ad Revenue (Total)', value: `$${parseFloat(stats?.totalAdRevenue || '0').toFixed(2)}`, icon: BarChart3 },
    { label: 'Credits Distributed', value: `$${parseFloat(stats?.totalCreditsDistributed || '0').toFixed(2)}`, icon: Wallet },
    { label: 'Rental Access Accounts', value: stats?.rentalAccessAccounts || 0, icon: Key },
    { label: 'Premium Businesses', value: stats?.premiumBusinessCount || 0, icon: Shield },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{label}</CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {statsLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">{value}</div>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/10">
        <CardHeader>
          <CardTitle className="text-sm">Current Pricing Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Special Offers</p>
              <p className="font-semibold">${pricingConfig?.specialOfferDaily ?? '3.50'}/day or ${pricingConfig?.specialOfferFlat30 ?? '75'}/30d</p>
            </div>
            <div>
              <p className="text-muted-foreground">Promo Banners</p>
              <p className="font-semibold">${pricingConfig?.promotionalBanner30 ?? '80'} / 30 days</p>
            </div>
            <div>
              <p className="text-muted-foreground">Tour Listings</p>
              <p className="font-semibold">${pricingConfig?.tourListing ?? '80'} one-time</p>
            </div>
            <div>
              <p className="text-muted-foreground">Rental Access</p>
              <p className="font-semibold">${pricingConfig?.rentalAccess ?? '80'} one-time</p>
            </div>
            <div>
              <p className="text-muted-foreground">Challenges</p>
              <p className="font-semibold text-green-600">Free</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sub-tabs */}
      <Tabs defaultValue="banner-ads">
        <ScrollArea className="w-full">
          <TabsList className="flex w-max">
            <TabsTrigger value="banner-ads" className="flex items-center gap-1"><Megaphone className="h-3.5 w-3.5" /> Promo Banners</TabsTrigger>
            <TabsTrigger value="special-offers" className="flex items-center gap-1"><Zap className="h-3.5 w-3.5" /> Special Offers</TabsTrigger>
            <TabsTrigger value="happy-hours" className="flex items-center gap-1"><Coffee className="h-3.5 w-3.5" /> Happy Hours</TabsTrigger>
            <TabsTrigger value="events" className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Events</TabsTrigger>
            <TabsTrigger value="tours" className="flex items-center gap-1"><Map className="h-3.5 w-3.5" /> Tours</TabsTrigger>
            <TabsTrigger value="rentals" className="flex items-center gap-1"><Car className="h-3.5 w-3.5" /> Rentals</TabsTrigger>
            <TabsTrigger value="credits" className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> Credits</TabsTrigger>
            <TabsTrigger value="pricing-config" className="flex items-center gap-1"><Settings2 className="h-3.5 w-3.5" /> Pricing Config</TabsTrigger>
          </TabsList>
        </ScrollArea>

        {/* Banner Ads */}
        <TabsContent value="banner-ads">
          <Card>
            <CardHeader>
              <CardTitle>Promotional Banners</CardTitle>
              <CardDescription>All active promotional banners ($80 / 30 days).</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Ends</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {adsLoading ? <LoadingRows /> : activeAds.length === 0 ? <EmptyState label="banner ads" /> :
                      activeAds.map((ad: any) => (
                        <TableRow key={`${ad.type}-${ad.id}`}>
                          <TableCell className="font-medium">{ad.businessName}</TableCell>
                          <TableCell><Badge variant={ad.type === 'Banner Ad' ? 'default' : 'secondary'}>{ad.type}</Badge></TableCell>
                          <TableCell className="max-w-[200px] truncate">{ad.title}</TableCell>
                          <TableCell><Badge variant="outline">{ad.category}</Badge></TableCell>
                          <TableCell>{ad.endDate ? format(new Date(ad.endDate), 'MMM dd, yyyy') : 'N/A'}</TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteAdMutation.mutate(ad.id)} isPending={deleteAdMutation.isPending} label="Ad" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Special Offers */}
        <TabsContent value="special-offers">
          <Card>
            <CardHeader>
              <CardTitle>Special Offers</CardTitle>
              <CardDescription>All special offers ($3.50/day or $75 flat for 30 days).</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Discount</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dealsLoading ? <LoadingRows /> : allDeals.length === 0 ? <EmptyState label="special offers" /> :
                      allDeals.map((deal: any) => (
                        <TableRow key={deal.id}>
                          <TableCell className="font-medium">{deal.businessName || `Business #${deal.businessId}`}</TableCell>
                          <TableCell className="max-w-[200px] truncate">{deal.title}</TableCell>
                          <TableCell>{deal.discountType === 'PERCENTAGE' ? `${deal.discountValue}%` : `$${deal.discountValue}`}</TableCell>
                          <TableCell>{deal.durationDays ? `${deal.durationDays}d` : '—'}</TableCell>
                          <TableCell>
                            <Badge variant={deal.isActive ? 'default' : 'secondary'}>{deal.isActive ? 'Active' : 'Inactive'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteDealMutation.mutate(deal.id)} isPending={deleteDealMutation.isPending} label="Special Offer" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Happy Hours */}
        <TabsContent value="happy-hours">
          <Card>
            <CardHeader>
              <CardTitle>Happy Hours</CardTitle>
              <CardDescription>All happy hour listings across the platform.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Day</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Discount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {hhLoading ? <LoadingRows /> : happyHours.length === 0 ? <EmptyState label="happy hours" /> :
                      happyHours.map((hh: any) => (
                        <TableRow key={hh.id}>
                          <TableCell className="font-medium">{hh.businessName || `Business #${hh.businessId}`}</TableCell>
                          <TableCell className="max-w-[180px] truncate">{hh.title}</TableCell>
                          <TableCell className="capitalize">{hh.dayOfWeek}</TableCell>
                          <TableCell>{hh.startTime} – {hh.endTime}</TableCell>
                          <TableCell>{hh.discountPercentage}%</TableCell>
                          <TableCell>
                            <Badge variant={hh.isActive ? 'default' : 'secondary'}>{hh.isActive ? 'Active' : 'Inactive'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteHHMutation.mutate(hh.id)} isPending={deleteHHMutation.isPending} label="Happy Hour" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Events */}
        <TabsContent value="events">
          <Card>
            <CardHeader>
              <CardTitle>Events</CardTitle>
              <CardDescription>All events posted on the platform.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Organizer</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eventsLoading ? <LoadingRows /> : allEvents.length === 0 ? <EmptyState label="events" /> :
                      allEvents.map((ev: any) => (
                        <TableRow key={ev.id}>
                          <TableCell className="font-medium max-w-[200px] truncate">{ev.title}</TableCell>
                          <TableCell>{ev.organizer || '—'}</TableCell>
                          <TableCell className="max-w-[150px] truncate">{ev.location || '—'}</TableCell>
                          <TableCell>{ev.startDate ? format(new Date(ev.startDate), 'MMM dd, yyyy') : '—'}</TableCell>
                          <TableCell>
                            <Badge variant={ev.status === 'active' ? 'default' : 'secondary'}>{ev.status || 'active'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteEventMutation.mutate(ev.id)} isPending={deleteEventMutation.isPending} label="Event" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tour Listings */}
        <TabsContent value="tours">
          <Card>
            <CardHeader>
              <CardTitle>Tour Listings</CardTitle>
              <CardDescription>All tour listings ($80 one-time fee per listing).</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Business</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {toursLoading ? <LoadingRows /> : tourListings.length === 0 ? <EmptyState label="tour listings" /> :
                      tourListings.map((tour: any) => (
                        <TableRow key={tour.id}>
                          <TableCell className="font-medium max-w-[200px] truncate">{tour.title}</TableCell>
                          <TableCell>{tour.businessName || `Business #${tour.businessId}`}</TableCell>
                          <TableCell>${parseFloat(tour.price || 0).toFixed(2)}</TableCell>
                          <TableCell>{tour.duration || '—'}</TableCell>
                          <TableCell>
                            <Badge variant={tour.isActive !== false ? 'default' : 'secondary'}>{tour.isActive !== false ? 'Active' : 'Inactive'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteTourMutation.mutate(tour.id)} isPending={deleteTourMutation.isPending} label="Tour Listing" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rental Listings */}
        <TabsContent value="rentals">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle>Rental Listings</CardTitle>
                <CardDescription>All rental listings ($80 one-time rental access fee). SuperAdmin can create listings for any RENTAL business.</CardDescription>
              </div>
              <Button onClick={() => setAddRentalOpen(true)} className="shrink-0">
                <Plus className="h-4 w-4 mr-2" /> Add Rental Listing
              </Button>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Business</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Daily Rate</TableHead>
                      <TableHead>Photos</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rentalsLoading ? <LoadingRows /> : rentalListings.length === 0 ? <EmptyState label="rental listings" /> :
                      rentalListings.map((r: any) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium max-w-[180px] truncate">{r.itemName}</TableCell>
                          <TableCell>{r.businessName || `Business #${r.businessId}`}</TableCell>
                          <TableCell><Badge variant="outline">{r.category}</Badge></TableCell>
                          <TableCell>${parseFloat(r.dailyRate || 0).toFixed(2)}/day</TableCell>
                          <TableCell>
                            {r.photos && r.photos.length > 0 ? (
                              <div className="flex gap-1">
                                <img src={r.photos[0]} alt="" className="h-8 w-8 object-cover rounded" />
                                {r.photos.length > 1 && <span className="text-xs text-muted-foreground self-center">+{r.photos.length - 1}</span>}
                              </div>
                            ) : <span className="text-xs text-muted-foreground">None</span>}
                          </TableCell>
                          <TableCell>
                            <Badge variant={r.isAvailable ? 'default' : 'secondary'}>{r.isAvailable ? 'Available' : 'Unavailable'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton onConfirm={() => deleteRentalMutation.mutate(r.id)} isPending={deleteRentalMutation.isPending} label="Rental Listing" />
                          </TableCell>
                        </TableRow>
                      ))
                    }
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Add Rental Dialog */}
          <Dialog open={addRentalOpen} onOpenChange={setAddRentalOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Rental Listing</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Select Rental Business</Label>
                  <Select value={rentalBusinessId} onValueChange={setRentalBusinessId}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Choose a RENTAL business..." />
                    </SelectTrigger>
                    <SelectContent>
                      {rentalBusinesses.length === 0 ? (
                        <SelectItem value="none" disabled>No RENTAL businesses found</SelectItem>
                      ) : rentalBusinesses.map((b: any) => (
                        <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {rentalBusinessId && rentalBusinessId !== "none" && (
                  <RentalUploadForm
                    businessId={parseInt(rentalBusinessId)}
                    onSuccess={() => {
                      setAddRentalOpen(false);
                      setRentalBusinessId("");
                      queryClient.invalidateQueries({ queryKey: ['/api/admin/rental-listings'] });
                    }}
                  />
                )}
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Credits */}
        <TabsContent value="credits">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Send Credits to Business</CardTitle>
                <CardDescription>Grant Advertisement Credits to a specific business.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Select Business</Label>
                  <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a business" />
                    </SelectTrigger>
                    <SelectContent>
                      {(businesses as any[]).map((b: any) => (
                        <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Amount ($)</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0.00"
                    value={creditAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || parseFloat(val) >= 0) setCreditAmount(val);
                    }}
                  />
                  {creditAmount && parseFloat(creditAmount) <= 0 && (
                    <p className="text-xs text-destructive">Amount must be greater than $0</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Reason / Message</Label>
                  <Textarea placeholder="Why are these credits being granted?" value={creditReason} onChange={(e) => setCreditReason(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    disabled={!selectedBusinessId || !creditAmount || parseFloat(creditAmount) <= 0 || sendCreditsMutation.isPending}
                    onClick={() => sendCreditsMutation.mutate({ businessId: parseInt(selectedBusinessId), amount: parseFloat(creditAmount), message: creditReason })}
                  >
                    {sendCreditsMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Send Credits
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!creditAmount || parseFloat(creditAmount) <= 0 || broadcastCreditsMutation.isPending}
                    onClick={() => broadcastCreditsMutation.mutate({ amount: parseFloat(creditAmount), message: creditReason })}
                  >
                    {broadcastCreditsMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Broadcast to All Businesses
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Pricing Config */}
        <TabsContent value="pricing-config">
          <PricingConfigPanel stats={stats} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface PricingConfig {
  specialOfferDaily: string;
  specialOfferFlat30: string;
  promotionalBannerDaily: string;
  promotionalBanner15: string;
  promotionalBanner30: string;
  tourListing: string;
  rentalAccess: string;
  eventPosting: string;
}

function PricingConfigPanel({ stats }: { stats: any }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [formValues, setFormValues] = useState<PricingConfig>({
    specialOfferDaily: '3.50', specialOfferFlat30: '75',
    promotionalBannerDaily: '3.50', promotionalBanner15: '40', promotionalBanner30: '80',
    tourListing: '80', rentalAccess: '80', eventPosting: '0',
  });

  const { data: pricingConfig, isLoading: configLoading } = useQuery<PricingConfig>({
    queryKey: ['/api/admin/pricing-config'],
  });

  const { data: rentalAccessAccounts = [], isLoading: accountsLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/rental-access-accounts'],
  });

  useEffect(() => {
    if (pricingConfig) {
      setFormValues(pricingConfig);
    }
  }, [pricingConfig]);

  const savePricingMutation = useMutation({
    mutationFn: async (values: PricingConfig) => {
      return apiRequest("PUT", "/api/admin/pricing-config", values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/pricing-config'] });
      toast({ title: "Pricing updated", description: "New pricing configuration saved." });
      setEditing(false);
    },
    onError: (e: any) => toast({ title: "Failed to save pricing", description: e.message, variant: "destructive" }),
  });

  const handleFieldChange = (field: keyof PricingConfig, value: string) => {
    setFormValues(prev => ({ ...prev, [field]: value }));
  };

  if (configLoading) return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Ad Revenue Summary
            </CardTitle>
            <CardDescription>Revenue breakdown from advertising and promotions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground">Total Ad Revenue</p>
              <p className="text-2xl font-bold text-green-600">${parseFloat(stats?.totalAdRevenue || '0').toFixed(2)}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Banner Revenue</p>
                <p className="text-lg font-bold">${parseFloat(stats?.bannerRevenue || '0').toFixed(2)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Special Offer Revenue</p>
                <p className="text-lg font-bold">${parseFloat(stats?.dealRevenue || '0').toFixed(2)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Tour Listing Revenue</p>
                <p className="text-lg font-bold">${parseFloat(stats?.tourListingRevenue || '0').toFixed(2)}</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <p className="text-xs text-muted-foreground">Rental Access Revenue</p>
                <p className="text-lg font-bold">${parseFloat(stats?.rentalAccessRevenue || '0').toFixed(2)}</p>
              </div>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground">Credits Distributed</p>
              <p className="text-lg font-bold text-blue-600">${parseFloat(stats?.totalCreditsDistributed || '0').toFixed(2)}</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-lg font-bold">{stats?.activeAds || 0}</p>
                <p className="text-xs text-muted-foreground">Active Banners</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-lg font-bold">{stats?.activeDeals || 0}</p>
                <p className="text-xs text-muted-foreground">Active Offers</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-lg font-bold">{stats?.rentalAccessAccounts || 0}</p>
                <p className="text-xs text-muted-foreground">Rental Access</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Settings2 className="h-5 w-5" />
                  Pricing Configuration
                </CardTitle>
                <CardDescription>{editing ? "Edit pricing values below." : "Click Edit to adjust pricing."}</CardDescription>
              </div>
              {!editing ? (
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit Pricing</Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setEditing(false); if (pricingConfig) setFormValues(pricingConfig); }}>Cancel</Button>
                  <Button size="sm" disabled={savePricingMutation.isPending} onClick={() => savePricingMutation.mutate(formValues)}>
                    {savePricingMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                    Save
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Special Offers — Daily Rate</p>
                  <p className="text-xs text-muted-foreground">Per-day cost for special offers</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.specialOfferDaily}
                      onChange={(e) => handleFieldChange('specialOfferDaily', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.specialOfferDaily}/day</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Special Offers — 30-Day Flat Rate</p>
                  <p className="text-xs text-muted-foreground">Flat rate for 30-day special offers</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.specialOfferFlat30}
                      onChange={(e) => handleFieldChange('specialOfferFlat30', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.specialOfferFlat30}/30 days</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Promo Banner — Daily Rate</p>
                  <p className="text-xs text-muted-foreground">Per-day cost for banner ads</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.promotionalBannerDaily}
                      onChange={(e) => handleFieldChange('promotionalBannerDaily', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.promotionalBannerDaily}/day</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Promo Banner — 15-Day Plan</p>
                  <p className="text-xs text-muted-foreground">Flat rate for 15-day banner ads</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.promotionalBanner15}
                      onChange={(e) => handleFieldChange('promotionalBanner15', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.promotionalBanner15}/15 days</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Promo Banner — 30-Day Plan</p>
                  <p className="text-xs text-muted-foreground">Flat rate for 30-day banner ads</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.promotionalBanner30}
                      onChange={(e) => handleFieldChange('promotionalBanner30', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.promotionalBanner30}/30 days</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Tour Listings</p>
                  <p className="text-xs text-muted-foreground">One-time listing fee</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.tourListing}
                      onChange={(e) => handleFieldChange('tourListing', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.tourListing} one-time</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Rental Access</p>
                  <p className="text-xs text-muted-foreground">One-time unlock fee</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.rentalAccess}
                      onChange={(e) => handleFieldChange('rentalAccess', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.rentalAccess} one-time</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div className="flex-1">
                  <p className="font-medium text-sm">Event Posting</p>
                  <p className="text-xs text-muted-foreground">One-time event fee</p>
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 w-28">
                    <span className="text-sm">$</span>
                    <Input type="number" step="0.01" min="0" value={formValues.eventPosting}
                      onChange={(e) => handleFieldChange('eventPosting', e.target.value)} className="h-8" />
                  </div>
                ) : (
                  <p className="font-bold text-sm">${formValues.eventPosting} one-time</p>
                )}
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border bg-green-50/50 dark:bg-green-950/10">
                <div>
                  <p className="font-medium text-sm">Community Challenges</p>
                  <p className="text-xs text-muted-foreground">Interactive QR challenges</p>
                </div>
                <Badge variant="secondary" className="bg-green-100 text-green-700">Free</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Rental Access Accounts
          </CardTitle>
          <CardDescription>Businesses that have purchased rental access.</CardDescription>
        </CardHeader>
        <CardContent>
          {accountsLoading ? (
            <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : rentalAccessAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No businesses have purchased rental access yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Purchased</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rentalAccessAccounts.map((acc: any) => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-medium">{acc.name}</TableCell>
                    <TableCell>#{acc.id}</TableCell>
                    <TableCell>{acc.rentalAccessPaidAt ? format(new Date(acc.rentalAccessPaidAt), 'MMM d, yyyy') : '—'}</TableCell>
                    <TableCell>
                      <Badge className="bg-green-100 text-green-700 gap-1">
                        <CheckCircle className="h-3 w-3" /> Active
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
