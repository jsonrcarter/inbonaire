import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Wrench, 
  Calendar, 
  Users, 
  TrendingUp, 
  Clock,
  DollarSign,
  BarChart3,
  Edit,
  Plus,
  Eye,
  CheckCircle,
  AlertCircle,
  MapPin,
  Phone,
  Star,
  Briefcase
} from 'lucide-react';

interface ServiceDashboardProps {
  businessData: any;
}

export function ServiceDashboard({ businessData }: ServiceDashboardProps) {
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [completedJobs, setCompletedJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchServiceData = async () => {
      try {
        const [servicesRes, appointmentsRes, jobsRes] = await Promise.all([
          fetch('/api/business/services'),
          fetch('/api/business/appointments'),
          fetch('/api/business/jobs/completed')
        ]);
        
        if (servicesRes.ok) setServices(await servicesRes.json());
        if (appointmentsRes.ok) setAppointments(await appointmentsRes.json());
        if (jobsRes.ok) setCompletedJobs(await jobsRes.json());
      } catch (error) {
        console.error('Error fetching service data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchServiceData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Appointments</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{appointments.filter((apt: any) => apt.isToday).length}</div>
            <p className="text-xs text-muted-foreground">
              Next: {appointments.length > 0 ? appointments[0]?.time : 'None scheduled'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue This Week</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$4,230</div>
            <p className="text-xs text-muted-foreground">
              +22% from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed Jobs</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedJobs.length}</div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Rating</CardTitle>
            <Star className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">4.9</div>
            <p className="text-xs text-muted-foreground">
              from 89 reviews
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Dashboard Tabs */}
      <Tabs defaultValue="appointments" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="appointments" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Appointment Schedule</h3>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Appointment
            </Button>
          </div>
          
          <div className="space-y-3">
            {appointments.length > 0 ? appointments.map((appointment: any) => (
              <Card key={appointment.id}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{appointment.time}</span>
                        <Badge variant={appointment.status === 'confirmed' ? 'default' : 'secondary'}>
                          {appointment.status}
                        </Badge>
                      </div>
                      <p className="font-medium">{appointment.customerName}</p>
                      <p className="text-sm text-muted-foreground">{appointment.service}</p>
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        <div className="flex items-center space-x-1">
                          <Phone className="h-3 w-3" />
                          <span>{appointment.phone}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <MapPin className="h-3 w-3" />
                          <span>{appointment.location}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">${appointment.price}</p>
                      <p className="text-sm text-muted-foreground">{appointment.duration}</p>
                      <div className="flex space-x-2 mt-2">
                        <Button size="sm" variant="outline">
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button size="sm" variant="outline">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Complete
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) : (
              <Card>
                <CardContent className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Appointments Today</h3>
                  <p className="text-muted-foreground">Appointments will appear here when customers book services</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="services" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Service Offerings</h3>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Service
            </Button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.length > 0 ? services.map((service: any) => (
              <Card key={service.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-sm">{service.name}</CardTitle>
                      <CardDescription>{service.category}</CardDescription>
                    </div>
                    <Badge variant={service.available ? 'default' : 'secondary'}>
                      {service.available ? 'Available' : 'Unavailable'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">{service.description}</p>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Price:</span>
                      <span className="font-medium">${service.price}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Duration:</span>
                      <span className="text-sm">{service.duration}</span>
                    </div>
                    <div className="flex space-x-2 mt-3">
                      <Button size="sm" variant="outline">
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button size="sm" variant="outline">
                        <Eye className="h-3 w-3 mr-1" />
                        View
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) : (
              <Card className="col-span-full">
                <CardContent className="text-center py-8">
                  <Wrench className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Services Listed</h3>
                  <p className="text-muted-foreground mb-4">Start by adding your first service offering</p>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Service
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="jobs" className="space-y-4">
          <h3 className="text-lg font-semibold">Job History</h3>
          <div className="space-y-3">
            {completedJobs.length > 0 ? completedJobs.map((job: any) => (
              <Card key={job.id}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium">{job.service}</p>
                      <p className="text-sm text-muted-foreground">Customer: {job.customerName}</p>
                      <p className="text-sm text-muted-foreground">Completed: {job.completedDate}</p>
                      <div className="flex items-center space-x-1 mt-1">
                        <Star className="h-4 w-4 text-yellow-500" />
                        <span className="text-sm">{job.rating}/5</span>
                        {job.review && (
                          <span className="text-sm text-muted-foreground ml-2">"{job.review}"</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">${job.amount}</p>
                      <Badge variant="outline" className="text-green-600 border-green-300">
                        Completed
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) : (
              <Card>
                <CardContent className="text-center py-8">
                  <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Completed Jobs</h3>
                  <p className="text-muted-foreground">Completed jobs will appear here after appointments are finished</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <h3 className="text-lg font-semibold">Service Analytics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Popular Services</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Air Conditioning Repair</span>
                    <span>28 bookings</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Plumbing Service</span>
                    <span>22 bookings</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Electrical Work</span>
                    <span>18 bookings</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue by Service</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>HVAC Services</span>
                    <span>$2,450</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Plumbing</span>
                    <span>$1,680</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Electrical</span>
                    <span>$1,230</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Customer Satisfaction</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>5 Stars</span>
                    <span>68%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>4 Stars</span>
                    <span>24%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>3 Stars</span>
                    <span>8%</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Monthly Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Jobs Completed</span>
                    <span>{completedJobs.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Revenue</span>
                    <span>$8,360</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Avg. Job Value</span>
                    <span>$186</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <h3 className="text-lg font-semibold">Service Business Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Business Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="businessName">Business Name</Label>
                  <Input id="businessName" defaultValue={businessData?.name} />
                </div>
                <div>
                  <Label htmlFor="businessDescription">Description</Label>
                  <Textarea id="businessDescription" defaultValue={businessData?.description} />
                </div>
                <div>
                  <Label htmlFor="serviceArea">Service Area</Label>
                  <Input id="serviceArea" defaultValue={businessData?.serviceArea} />
                </div>
                <div>
                  <Label htmlFor="licenseNumber">License Number</Label>
                  <Input id="licenseNumber" defaultValue={businessData?.licenseNumber} />
                </div>
                <Button>Save Changes</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Service Hours</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span>Monday</span>
                    <span className="text-sm text-muted-foreground">8:00 AM - 6:00 PM</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Tuesday</span>
                    <span className="text-sm text-muted-foreground">8:00 AM - 6:00 PM</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Wednesday</span>
                    <span className="text-sm text-muted-foreground">8:00 AM - 6:00 PM</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Saturday</span>
                    <span className="text-sm text-muted-foreground">9:00 AM - 4:00 PM</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Sunday</span>
                    <span className="text-sm text-muted-foreground">Closed</span>
                  </div>
                </div>
                <Button variant="outline">Edit Hours</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Emergency Services</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <input type="checkbox" id="emergency" defaultChecked />
                  <Label htmlFor="emergency">Offer 24/7 Emergency Services</Label>
                </div>
                <div>
                  <Label htmlFor="emergencyRate">Emergency Rate Multiplier</Label>
                  <Input id="emergencyRate" defaultValue="1.5x" />
                </div>
                <div>
                  <Label htmlFor="emergencyPhone">Emergency Contact</Label>
                  <Input id="emergencyPhone" defaultValue="+599 123 4567" />
                </div>
                <Button variant="outline">Update Emergency Settings</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Service Policies</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cancellationPolicy">Cancellation Policy</Label>
                  <Textarea id="cancellationPolicy" placeholder="Enter your cancellation policy..." />
                </div>
                <div>
                  <Label htmlFor="warrantyPolicy">Warranty Policy</Label>
                  <Textarea id="warrantyPolicy" placeholder="Enter your warranty policy..." />
                </div>
                <Button variant="outline">Update Policies</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}