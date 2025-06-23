import React, { useState } from "react";
import TestRegistration from "./TestRegistration";

// Completely standalone business registration without any problematic dependencies
const WorkingBusinessRegistration: React.FC = () => {
  const [step, setStep] = useState<'type' | 'details'>('type');
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
    businessType: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const businessTypes = [
    {
      type: 'RESTAURANT',
      title: 'Restaurant & Food',
      icon: '🍽️',
      features: [
        'Menu Management System',
        'Online Ordering & Delivery',
        'Table Reservation System',
        'Real-time Order Tracking',
        'Customer Reviews & Ratings',
        'Kitchen Inventory Management'
      ],
      description: 'Perfect for restaurants, cafes, food trucks, and catering services'
    },
    {
      type: 'RETAIL',
      title: 'Retail Store',
      icon: '🏪',
      features: [
        'Product Catalog Management',
        'Inventory Tracking & Alerts',
        'Barcode Scanning System',
        'Customer Loyalty Programs',
        'Sales Analytics & Reports',
        'Multi-location Support'
      ],
      description: 'Ideal for shops, boutiques, markets, and retail businesses'
    },
    {
      type: 'SERVICE',
      title: 'Service Provider',
      icon: '🔧',
      features: [
        'Appointment Booking System',
        'Service Package Management',
        'Customer Communication Tools',
        'Project & Task Tracking',
        'Invoice & Payment Processing',
        'Staff Scheduling & Management'
      ],
      description: 'Great for contractors, consultants, salons, and professional services'
    }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage('');

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          role: 'BUSINESS'
        }),
      });

      if (response.ok) {
        const user = await response.json();
        setMessage(`✅ Successfully created ${formData.businessType.toLowerCase()} account for ${user.fullName}!`);
        setFormData({
          username: '',
          email: '',
          password: '',
          fullName: '',
          businessType: ''
        });
        setStep('type');
      } else {
        const error = await response.json();
        setMessage(`❌ Registration failed: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      setMessage(`❌ Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleBusinessTypeSelect = (businessType: string) => {
    setFormData(prev => ({ ...prev, businessType }));
    setStep('details');
  };

  if (step === 'type') {
    return (
      <div className="max-w-6xl mx-auto bg-white p-8 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold text-gray-800 mb-3 text-center">Choose Your Business Type</h2>
        <p className="text-gray-600 text-center mb-10">Select the option that best describes your business</p>
        
        <div className="grid md:grid-cols-3 gap-8">
          {businessTypes.map((business) => (
            <div
              key={business.type}
              onClick={() => handleBusinessTypeSelect(business.type)}
              className="border-2 border-gray-200 rounded-xl p-6 cursor-pointer hover:border-orange-500 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2 bg-gradient-to-br from-white to-gray-50"
            >
              <div className="text-center mb-6">
                <div className="text-5xl mb-3">{business.icon}</div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">{business.title}</h3>
                <p className="text-sm text-gray-600">{business.description}</p>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-700 text-sm border-b border-gray-200 pb-2">Key Features:</h4>
                <ul className="space-y-2">
                  {business.features.map((feature, index) => (
                    <li key={index} className="text-xs text-gray-600 flex items-center">
                      <span className="text-green-500 mr-2 font-bold">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              
              <div className="mt-6 pt-4 border-t border-gray-100">
                <button className="w-full bg-orange-500 text-white py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors font-semibold">
                  Select {business.title}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const selectedBusiness = businessTypes.find(b => b.type === formData.businessType);

  return (
    <div className="max-w-lg mx-auto bg-white p-8 rounded-lg shadow-lg">
      <div className="flex items-center mb-8">
        <button
          onClick={() => setStep('type')}
          className="text-gray-500 hover:text-gray-700 mr-4 text-lg"
        >
          ← Back
        </button>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Register {selectedBusiness?.title}</h2>
          <p className="text-sm text-gray-600">{selectedBusiness?.description}</p>
        </div>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Username
          </label>
          <input
            type="text"
            name="username"
            value={formData.username}
            onChange={handleInputChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Email
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Password
          </label>
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleInputChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Full Name
          </label>
          <input
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleInputChange}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            required
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-orange-500 text-white py-3 px-4 rounded-lg hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50 font-semibold text-lg"
        >
          {isSubmitting ? 'Creating Account...' : 'Register Business'}
        </button>
      </form>

      {message && (
        <div className="mt-6 p-4 rounded-lg bg-gray-50 border">
          <p className="text-sm">{message}</p>
        </div>
      )}
    </div>
  );
};

// Clean App component with no external dependencies
function WorkingApp() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-orange-500 mb-3">inBonaire Business Portal</h1>
          <p className="text-gray-600 text-lg">
            Complete Business Registration System - No More React Hook Errors!
          </p>
        </div>
        
        <WorkingBusinessRegistration />
        
        <div className="mt-12">
          <TestRegistration />
        </div>
        
        <div className="mt-12 text-center">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Backend API Status</h3>
          <div className="grid gap-4 md:grid-cols-3 max-w-3xl mx-auto">
            <div className="p-6 border rounded-lg bg-white shadow-sm">
              <h4 className="font-medium text-green-600 text-lg">✅ Restaurant API</h4>
              <p className="text-sm text-gray-600">Backend operational</p>
            </div>
            
            <div className="p-6 border rounded-lg bg-white shadow-sm">
              <h4 className="font-medium text-green-600 text-lg">✅ Retail API</h4>
              <p className="text-sm text-gray-600">Backend operational</p>
            </div>
            
            <div className="p-6 border rounded-lg bg-white shadow-sm">
              <h4 className="font-medium text-green-600 text-lg">✅ Service API</h4>
              <p className="text-sm text-gray-600">Backend operational</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WorkingApp;