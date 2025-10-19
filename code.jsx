// src/App.js
import React, { useState } from 'react';

function App() {
  // State for base IP address
  const [baseIP, setBaseIP] = useState('192.168.10.10');
  
  // State for departments: array of {name: string, count: number}
  const [departments, setDepartments] = useState([
    { name: 'Telesales', count: 60 },
    { name: 'Operation', count: 12 },
    { name: 'Mapping', count: 9 },
    { name: 'Customer Service', count: 13 },
    { name: 'HR/Admin', count: 7 }
  ]);
  
  // State for calculation results: array of objects with subnet details
  const [results, setResults] = useState([]);
  
  // State for showing calculation steps
  const [showSteps, setShowSteps] = useState(false);
  
  // State for calculation steps text
  const [calcSteps, setCalcSteps] = useState('');

  // Function to add a new department
  const addDepartment = () => {
    setDepartments([...departments, { name: '', count: 0 }]);
  };

  // Function to remove a department by index
  const removeDepartment = (index) => {
    const newDepts = departments.filter((_, i) => i !== index);
    setDepartments(newDepts);
  };

  // Function to update department name or count
  const updateDepartment = (index, field, value) => {
    const newDepts = [...departments];
    newDepts[index][field] = field === 'count' ? parseInt(value) || 0 : value;
    setDepartments(newDepts);
  };

  // Helper: Convert IP to binary string (32 bits)
  const ipToBinary = (ip) => {
    return ip.split('.').map(octet => parseInt(octet).toString(2).padStart(8, '0')).join('');
  };

  // Helper: Convert binary string to IP
  const binaryToIP = (binary) => {
    return binary.match(/.{8}/g).map(bin => parseInt(bin, 2)).join('.');
  };

  // Helper: Calculate subnet mask from prefix length
  const prefixToMask = (prefix) => {
    const maskBinary = '1'.repeat(prefix) + '0'.repeat(32 - prefix);
    return binaryToIP(maskBinary);
  };

  // Function to calculate VLSM for a department
  const generateSubnetDetails = (networkIP, prefix, hostCount) => {
    // Network IP is already in decimal
    const networkBinary = ipToBinary(networkIP);
    
    // Subnet mask
    const subnetMask = prefixToMask(prefix);
    
    // Broadcast IP: Network IP OR (NOT subnet mask)
    const maskBinary = ipToBinary(subnetMask);
    const invertedMask = maskBinary.split('').map(bit => bit === '0' ? '1' : '0').join('');
    const broadcastBinary = (parseInt(networkBinary, 2) | parseInt(invertedMask, 2)).toString(2).padStart(32, '0');
    const broadcastIP = binaryToIP(broadcastBinary);
    
    // First valid IP: Network IP + 1
    const firstValidBinary = (parseInt(networkBinary, 2) + 1).toString(2).padStart(32, '0');
    const firstValidIP = binaryToIP(firstValidBinary);
    
    // Last valid IP: Broadcast IP - 1
    const lastValidBinary = (parseInt(broadcastBinary, 2) - 1).toString(2).padStart(32, '0');
    const lastValidIP = binaryToIP(lastValidBinary);
    
    return {
      subnetMask,
      networkIP,
      firstValidIP,
      lastValidIP,
      broadcastIP
    };
  };

  // Main VLSM calculation function
  const calculateVLSM = () => {
    // Validate base IP
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(baseIP)) {
      alert('Invalid IP address format.');
      return;
    }
    
    // Assume /24 prefix for class C (192.168.x.x)
    const basePrefix = 24;
    const baseNetworkBinary = ipToBinary(baseIP).substring(0, 24) + '00000000'; // Set host bits to 0
    const baseNetworkIP = binaryToIP(baseNetworkBinary);
    
    // Sort departments by count descending
    const sortedDepts = [...departments].sort((a, b) => b.count - a.count);
    
    let currentNetworkBinary = baseNetworkBinary;
    const resultsArray = [];
    let steps = `VLSM Calculation Steps for Base IP: ${baseIP} (assumed /24 network)\n\n`;
    
    sortedDepts.forEach((dept, index) => {
      if (dept.count <= 0) return; // Skip invalid
      
      // Calculate required host bits: 2^k >= count + 2 (network + broadcast)
      const requiredHosts = dept.count + 2;
      let hostBits = 1;
      while (Math.pow(2, hostBits) < requiredHosts) hostBits++;
      
      const prefix = 32 - hostBits;
      const subnetSize = Math.pow(2, hostBits);
      
      // Generate details
      const details = generateSubnetDetails(binaryToIP(currentNetworkBinary), prefix, dept.count);
      
      resultsArray.push({
        department: dept.name,
        ...details
      });
      
      // Update steps
      steps += `Department: ${dept.name} (Hosts: ${dept.count})\n`;
      steps += `  Required addresses: ${requiredHosts} (hosts + network + broadcast)\n`;
      steps += `  Host bits needed: ${hostBits} (2^${hostBits} = ${subnetSize} >= ${requiredHosts})\n`;
      steps += `  Subnet prefix: /${prefix}\n`;
      steps += `  Network IP: ${details.networkIP} (Binary: ${ipToBinary(details.networkIP)})\n`;
      steps += `  Subnet Mask: ${details.subnetMask} (Binary: ${ipToBinary(details.subnetMask)})\n`;
      steps += `  Broadcast IP: ${details.broadcastIP} (Binary: ${ipToBinary(details.broadcastIP)})\n`;
      steps += `  Valid IPs: ${details.firstValidIP} to ${details.lastValidIP}\n\n`;
      
      // Move to next subnet: Add subnet size to current network
      currentNetworkBinary = (parseInt(currentNetworkBinary, 2) + subnetSize).toString(2).padStart(32, '0');
    });
    
    setResults(resultsArray);
    setCalcSteps(steps);
    setShowSteps(true); // Unhide the button after calculation
  };

  // Function to export results as CSV
  const exportToCSV = () => {
    if (results.length === 0) return;
    
    const headers = ['Department Name', 'Subnet Mask', 'Network IP', '1st Valid IP', 'Last Valid IP', 'Broadcast IP'];
    const csvContent = [
      headers.join(','),
      ...results.map(row => [
        row.department,
        row.subnetMask,
        row.networkIP,
        row.firstValidIP,
        row.lastValidIP,
        row.broadcastIP
      ].join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vlsm_results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto bg-white shadow-lg rounded-lg p-6">
        <h1 className="text-3xl font-bold text-center mb-6">VLSM Subnet Calculator</h1>
        
        {/* Input Section */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Base IP Address</label>
          <input
            type="text"
            value={baseIP}
            onChange={(e) => setBaseIP(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded"
            placeholder="e.g., 192.168.10.10"
          />
        </div>
        
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-2">Departments</h2>
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-200">
                <th className="border border-gray-300 p-2">Department Name</th>
                <th className="border border-gray-300 p-2">PC/IP Count</th>
                <th className="border border-gray-300 p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((dept, index) => (
                <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="border border-gray-300 p-2">
                    <input
                      type="text"
                      value={dept.name}
                      onChange={(e) => updateDepartment(index, 'name', e.target.value)}
                      className="w-full p-1 border border-gray-300 rounded"
                    />
                  </td>
                  <td className="border border-gray-300 p-2">
                    <input
                      type="number"
                      value={dept.count}
                      onChange={(e) => updateDepartment(index, 'count', e.target.value)}
                      className="w-full p-1 border border-gray-300 rounded"
                    />
                  </td>
                  <td className="border border-gray-300 p-2 text-center">
                    <button
                      onClick={() => removeDepartment(index)}
                      className="bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            onClick={addDepartment}
            className="mt-2 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
          >
            + Add Department
          </button>
        </div>
        
        <button
          onClick={calculateVLSM}
          className="w-full bg-green-500 text-white py-2 rounded hover:bg-green-600 mb-6"
        >
          Generate Subnet Table
        </button>
        
        {/* Output Table */}
        {results.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl font-semibold mb-2">Subnet Results</h2>
            <table className="w-full border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-200">
                  <th className="border border-gray-300 p-2">Department Name</th>
                  <th className="border border-gray-300 p-2">Subnet Mask</th>
                  <th className="border border-gray-300 p-2">Network IP</th>
                  <th className="border border-gray-300 p-2">1st Valid IP</th>
                  <th className="border border-gray-300 p-2">Last Valid IP</th>
                  <th className="border border-gray-300 p-2">Broadcast IP</th>
                </tr>
              </thead>
              <tbody>
                {results.map((row, index) => (
                  <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="border border-gray-300 p-2">{row.department}</td>
                    <td className="border border-gray-300 p-2">{row.subnetMask}</td>
                    <td className="border border-gray-300 p-2">{row.networkIP}</td>
                    <td className="border border-gray-300 p-2">{row.firstValidIP}</td>
                    <td className="border border-gray-300 p-2">{row.lastValidIP}</td>
                    <td className="border border-gray-300 p-2">{row.broadcastIP}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              onClick={exportToCSV}
              className="mt-4 bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600"
            >
              Download as CSV
            </button>
          </div>
        )}
        
        {/* Calculation Steps */}
        {showSteps && (
          <div className="mb-6">
            <button
              onClick={() => setShowSteps(!showSteps)}
              className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600 mb-2"
            >
              {showSteps ? 'Hide' : 'Show'} Calculation Steps
            </button>
            {showSteps && (
              <div className="bg-gray-50 p-4 rounded border">
                <h3 className="font-semibold mb-2">Step-by-Step Calculations</h3>
                <pre className="whitespace-pre-wrap text-sm">{calcSteps}</pre>
                <div className="mt-4 p-4 bg-blue-50 rounded">
                  <h4 className="font-semibold">AI Explanation:</h4>
                  <p className="text-sm">
                    VLSM (Variable Length Subnet Mask) is a technique to divide a network into subnets of different sizes, optimizing IP address usage. 
                    We sort departments by host count, assign the largest subnet first, and calculate masks based on required hosts (including network and broadcast addresses). 
                    This ensures no wasted IPs and no overlaps!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
