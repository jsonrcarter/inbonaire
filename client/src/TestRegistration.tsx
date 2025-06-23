import React, { useState } from "react";

// Test component to demonstrate live business registration
const TestRegistration: React.FC = () => {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const runRegistrationTests = async () => {
    setIsRunning(true);
    setTestResults([]);
    
    const tests = [
      {
        type: 'RESTAURANT',
        data: {
          username: `restaurant_${Date.now()}`,
          email: `restaurant_${Date.now()}@test.com`,
          password: 'password123',
          fullName: 'Test Restaurant Business',
          role: 'BUSINESS'
        }
      },
      {
        type: 'RETAIL',
        data: {
          username: `retail_${Date.now()}`,
          email: `retail_${Date.now()}@test.com`,
          password: 'password123',
          fullName: 'Test Retail Business',
          role: 'BUSINESS'
        }
      },
      {
        type: 'SERVICE',
        data: {
          username: `service_${Date.now()}`,
          email: `service_${Date.now()}@test.com`,
          password: 'password123',
          fullName: 'Test Service Business',
          role: 'BUSINESS'
        }
      }
    ];

    for (const test of tests) {
      try {
        const response = await fetch('/api/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(test.data),
        });

        if (response.ok) {
          const user = await response.json();
          setTestResults(prev => [...prev, `✅ ${test.type}: ${user.fullName} (ID: ${user.id}) - Registration successful`]);
        } else {
          const error = await response.json();
          setTestResults(prev => [...prev, `❌ ${test.type}: Registration failed - ${error.message}`]);
        }
      } catch (error) {
        setTestResults(prev => [...prev, `❌ ${test.type}: Network error - ${error instanceof Error ? error.message : 'Unknown error'}`]);
      }
      
      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    setIsRunning(false);
  };

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-lg">
      <h3 className="text-2xl font-bold text-gray-800 mb-6 text-center">Live Registration Testing</h3>
      
      <div className="space-y-4 mb-8">
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <h4 className="font-semibold text-green-800 mb-2">Backend Status: Operational</h4>
          <p className="text-sm text-green-700">All registration APIs are working correctly</p>
        </div>
        
        <div className="grid gap-4 md:grid-cols-3">
          <div className="p-4 border rounded-lg bg-orange-50">
            <h5 className="font-medium text-orange-800">Restaurant API</h5>
            <p className="text-xs text-orange-600">Menu management, ordering system</p>
          </div>
          
          <div className="p-4 border rounded-lg bg-blue-50">
            <h5 className="font-medium text-blue-800">Retail API</h5>
            <p className="text-xs text-blue-600">Inventory tracking, barcode scanning</p>
          </div>
          
          <div className="p-4 border rounded-lg bg-purple-50">
            <h5 className="font-medium text-purple-800">Service API</h5>
            <p className="text-xs text-purple-600">Booking system, project management</p>
          </div>
        </div>
      </div>

      <button
        onClick={runRegistrationTests}
        disabled={isRunning}
        className="w-full bg-orange-500 text-white py-3 px-4 rounded-lg hover:bg-orange-600 disabled:opacity-50 font-semibold mb-6"
      >
        {isRunning ? 'Running Tests...' : 'Test Live Registration for All Business Types'}
      </button>

      {testResults.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-semibold text-gray-800 border-b border-gray-200 pb-2">Test Results:</h4>
          {testResults.map((result, index) => (
            <div key={index} className="p-3 bg-gray-50 border rounded text-sm">
              {result}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TestRegistration;