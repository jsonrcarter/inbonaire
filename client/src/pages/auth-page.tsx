import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { FlamingoLogo } from "@/lib/flamingo-logo";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { insertUserSchema, userRoleEnum } from "@shared/schema";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Building2, User } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = insertUserSchema
  .extend({
    confirmPassword: z.string().min(1, "Confirm password is required"),
    role: z.enum(['CUSTOMER', 'BUSINESS']).default('CUSTOMER'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [user, navigate]);

  // Login form
  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onLoginSubmit = (values: LoginValues) => {
    loginMutation.mutate(values);
  };

  // Register form
  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      fullName: "",
    },
  });

  const onRegisterSubmit = (values: RegisterValues) => {
    // Remove confirmPassword as it's not in the API schema
    const { confirmPassword, ...registerData } = values;
    registerMutation.mutate(registerData);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col lg:flex-row">
      <div className="lg:w-1/2 p-8 flex flex-col justify-center">
        <div className="flex items-center justify-center mb-6">
          <FlamingoLogo className="h-12 w-12 text-amber-500" />
          <h1 className="ml-2 text-2xl font-bold text-primary">InBonaire</h1>
        </div>

        <Tabs
          defaultValue="login"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "login" | "register")}
          className="w-full max-w-md mx-auto"
        >
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="register">Register</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <Form {...loginForm}>
              <form
                onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={loginForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username or Email</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your username or email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Enter your password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? "Logging in..." : "Login"}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Button
                  variant="link"
                  className="p-0"
                  onClick={() => setActiveTab("register")}
                >
                  Register
                </Button>
              </p>
            </div>
          </TabsContent>

          <TabsContent value="register">
            <Form {...registerForm}>
              <form
                onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={registerForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Choose a username" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="Enter your email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Create a password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Confirm your password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Account Type</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-4"
                        >
                          <div className="flex items-center space-x-2 border rounded-md p-3 cursor-pointer hover:bg-gray-50 transition-colors flex-1">
                            <RadioGroupItem value="CUSTOMER" id="customer" />
                            <Label htmlFor="customer" className="flex items-center cursor-pointer">
                              <User className="h-5 w-5 mr-2 text-muted-foreground" />
                              <div>
                                <p className="font-medium">Customer</p>
                                <p className="text-sm text-muted-foreground">Browse local businesses and events</p>
                              </div>
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2 border rounded-md p-3 cursor-pointer hover:bg-gray-50 transition-colors flex-1">
                            <RadioGroupItem value="BUSINESS" id="business" />
                            <Label htmlFor="business" className="flex items-center cursor-pointer">
                              <Building2 className="h-5 w-5 mr-2 text-muted-foreground" />
                              <div>
                                <p className="font-medium">Business</p>
                                <p className="text-sm text-muted-foreground">Manage your business profile and orders</p>
                              </div>
                            </Label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={registerMutation.isPending}
                >
                  {registerMutation.isPending ? "Registering..." : "Register"}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Already have an account?{" "}
                <Button
                  variant="link"
                  className="p-0"
                  onClick={() => setActiveTab("login")}
                >
                  Login
                </Button>
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <div className="hidden lg:block lg:w-1/2 bg-primary">
        <div className="h-full flex flex-col justify-center items-center text-white p-8">
          <div className="max-w-md text-center">
            <h2 className="text-3xl font-bold mb-4">
              One App for All Your Bonaire Needs
            </h2>
            <p className="text-lg mb-6">
              Whether you're a visitor exploring Bonaire or a local business owner,
              inBonaire provides everything you need in one convenient app.
            </p>
            
            <div className="grid grid-cols-2 gap-6 mb-8">
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-3 flex items-center">
                  <User className="mr-2 h-5 w-5" /> For Customers
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Find restaurants and local cuisine
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Discover events and activities
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Explore shops and services
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Save favorites for easy access
                  </li>
                </ul>
              </div>
              
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-3 flex items-center">
                  <Building2 className="mr-2 h-5 w-5" /> For Business Owners
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Manage your business profile
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Process customer orders
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Handle payments securely
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Track business analytics
                  </li>
                </ul>
              </div>
            </div>
            
            <div className="inline-block border-2 border-white px-6 py-3 rounded-lg">
              Join our community today!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
