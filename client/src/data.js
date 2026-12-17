export const farms = [
  { id: 1, name: 'Green Valley Estate', location: 'Meerut, Uttar Pradesh', acres: 124, crops: 'Wheat, Sugarcane', status: 'Healthy', progress: 82, color: 'green' },
  { id: 2, name: 'Riverbend Fields', location: 'Shamli, Uttar Pradesh', acres: 86, crops: 'Rice, Mustard', status: 'Needs attention', progress: 64, color: 'amber' },
  { id: 3, name: 'Sunrise Organics', location: 'Muzaffarnagar, Uttar Pradesh', acres: 52, crops: 'Tomato, Potato', status: 'Healthy', progress: 91, color: 'green' },
]
export const activities = [
  { title: 'Irrigation completed', detail: 'North wheat field · Green Valley Estate', time: '10:42 AM', icon: 'Droplets', tone: 'blue' },
  { title: 'Inventory updated', detail: 'Urea fertilizer · 24 bags added', time: '09:18 AM', icon: 'Package', tone: 'violet' },
  { title: 'Harvest task assigned', detail: 'Field team · Riverbend Fields', time: 'Yesterday', icon: 'ClipboardCheck', tone: 'orange' },
  { title: 'Payment received', detail: 'Sharma Agro Traders · ₹48,500', time: 'Yesterday', icon: 'IndianRupee', tone: 'green' },
]
export const navGroups = [
  { label: 'WORKSPACE', items: [
    { label: 'Overview', path: '/', icon: 'LayoutDashboard' },
    { label: 'Farms & Fields', path: '/farms', icon: 'Wheat' },
    { label: 'Crop Management', path: '/crops', icon: 'Sprout' },
    { label: 'Inventory', path: '/inventory', icon: 'Package' },
    { label: 'Employees', path: '/employees', icon: 'Users' },
  ]},
  { label: 'OPERATIONS', items: [
    { label: 'Irrigation', path: '/irrigation', icon: 'Droplets' },
    { label: 'Harvest & Sales', path: '/harvest', icon: 'ShoppingBasket' },
    { label: 'Finance', path: '/finance', icon: 'Wallet' },
    { label: 'Equipment', path: '/equipment', icon: 'Tractor' },
  ]},
  { label: 'INSIGHTS', items: [
    { label: 'Weather', path: '/weather', icon: 'CloudSun' },
    { label: 'Reports', path: '/reports', icon: 'ChartNoAxesCombined' },
  ]},
]
