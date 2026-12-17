import { LayoutDashboard, MapPinned, Layers, Sprout, Package, Users, Droplets, ShoppingBasket, Wallet, Tractor, ClipboardList, CloudSun, ChartNoAxesCombined, Settings } from 'lucide-react'

export const navigation = [
  { title: 'YOUR FARM', items: [
    { key: 'dashboard', label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { key: 'farms', label: 'Farms', path: '/farms', icon: MapPinned },
    { key: 'fields', label: 'Fields & plots', path: '/fields', icon: Layers },
    { key: 'crops', label: 'Crop management', path: '/crops', icon: Sprout },
    { key: 'inventory', label: 'Inventory', path: '/inventory', icon: Package },
    { key: 'irrigation', label: 'Irrigation', path: '/irrigation', icon: Droplets },
    { key: 'harvest', label: 'Harvest & sales', path: '/harvest', icon: ShoppingBasket },
  ]},
  { title: 'OPERATIONS', items: [
    { key: 'employees', label: 'People', path: '/employees', icon: Users },
    { key: 'equipment', label: 'Equipment', path: '/equipment', icon: Tractor },
    { key: 'tasks', label: 'Tasks', path: '/tasks', icon: ClipboardList },
  ]},
  { title: 'INSIGHTS', items: [
    { key: 'finance', label: 'Finance', path: '/finance', icon: Wallet },
    { key: 'weather', label: 'Weather', path: '/weather', icon: CloudSun },
    { key: 'reports', label: 'Reports', path: '/reports', icon: ChartNoAxesCombined },
  ]},
  { title: 'PREFERENCES', items: [
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings },
  ]},
]

export const modules = {
  farms: {
    title: 'Farms & fields', singular: 'farm', description: 'A clear register of your land, fields, soil and water sources.',
    icon: MapPinned, accent: 'moss', relation: 'none',
    fields: [ ['name','Farm name','text'], ['location','Location','text'], ['acres','Total area (acres)','number'], ['crops','Main crops','text'], ['soil','Soil type','select',['Alluvial','Clay','Sandy','Loamy','Black cotton']], ['waterSource','Water source','select',['Borewell','Canal','Pond','Rain-fed','Mixed']], ['farmCode','Farm code','text'], ['status','Farm status','select',['Healthy','Needs attention','Inactive']] ],
    columns: ['name','location','acres','crops','soil','waterSource','status'],
    seed: [
      { id:'f1', name:'Green Valley Estate', location:'Meerut, Uttar Pradesh', acres:124, crops:'Wheat, Sugarcane', soil:'Alluvial', waterSource:'Borewell', farmCode:'GV-001', status:'Healthy' },
      { id:'f2', name:'Riverbend Fields', location:'Shamli, Uttar Pradesh', acres:86, crops:'Rice, Mustard', soil:'Loamy', waterSource:'Canal', farmCode:'RB-002', status:'Needs attention' },
      { id:'f3', name:'Sunrise Organics', location:'Muzaffarnagar, Uttar Pradesh', acres:52, crops:'Tomato, Potato', soil:'Sandy', waterSource:'Mixed', farmCode:'SO-003', status:'Healthy' },
    ],
  },
  fields: {
    title:'Fields & plots', singular:'field', description:'Give every plot a clear identity, area and relationship to its farm.', icon:Layers, accent:'moss', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['name','Field / plot name','text'], ['area','Area (acres)','number'], ['soil','Soil type','select',['Alluvial','Clay','Sandy','Loamy','Black cotton','Other']], ['waterSource','Water source','select',['Borewell','Canal','Pond','Rain-fed','Mixed','Other']], ['irrigationMethod','Irrigation method','select',['Drip','Sprinkler','Flood','Rain gun','Other']], ['status','Field status','select',['Active','Fallow','Under preparation','Needs attention']] ],
    columns:['name','farmId','area','soil','waterSource','irrigationMethod','status'],
    seed:[ {id:'field-f1-north',farmId:'f1',name:'North block',area:48,soil:'Alluvial',waterSource:'Borewell',irrigationMethod:'Sprinkler',status:'Active'}, {id:'field-f1-south',farmId:'f1',name:'South block',area:76,soil:'Alluvial',waterSource:'Borewell',irrigationMethod:'Flood',status:'Active'}, {id:'field-f2-east',farmId:'f2',name:'East field',area:22,soil:'Loamy',waterSource:'Canal',irrigationMethod:'Flood',status:'Active'}, {id:'field-f3-a',farmId:'f3',name:'Plot A',area:14,soil:'Sandy',waterSource:'Mixed',irrigationMethod:'Drip',status:'Active'} ],
  },
  crops: {
    title:'Crop management', singular:'crop record', description:'Follow crop cycles from land preparation to harvest.', icon:Sprout, accent:'leaf', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['fieldId','Field / plot','fieldRef'], ['crop','Crop name','text'], ['variety','Variety','text'], ['area','Area (acres)','number'], ['sowingDate','Sowing date','date'], ['expectedHarvest','Expected harvest','date'], ['seedRate','Seed rate (kg/acre)','number'], ['fertilizerPlan','Nutrient plan','text'], ['stage','Growth stage','select',['Land preparation','Sowing','Germination','Vegetative','Flowering','Harvest ready']], ['status','Crop status','select',['On track','Needs attention','Completed']] ],
    columns:['crop','variety','fieldId','area','sowingDate','expectedHarvest','stage','status'],
    seed:[ {id:'c1',farmId:'f1',crop:'Wheat',variety:'HD-2967',fieldId:'field-f1-north',fieldName:'North block',area:48,sowingDate:'2026-11-12',expectedHarvest:'2027-04-05',stage:'Vegetative',status:'On track'}, {id:'c2',farmId:'f2',crop:'Mustard',variety:'Pusa Bold',fieldId:'field-f2-east',fieldName:'East field',area:22,sowingDate:'2026-10-28',expectedHarvest:'2027-03-15',stage:'Flowering',status:'On track'}, {id:'c3',farmId:'f3',crop:'Potato',variety:'Kufri Pukhraj',fieldId:'field-f3-a',fieldName:'Plot A',area:14,sowingDate:'2026-10-16',expectedHarvest:'2027-01-25',stage:'Harvest ready',status:'Needs attention'} ],
  },
  inventory: {
    title:'Inventory', singular:'stock item', description:'Know what is available, what is running low and where it is stored.', icon:Package, accent:'amber', relation:'optional',
    fields:[ ['farmId','Assigned farm (optional)','farmRefOptional'], ['item','Item name','text'], ['category','Category','select',['Seeds','Fertiliser','Crop protection','Fuel','Tools','Other']], ['quantity','Available quantity','number'], ['unit','Unit','select',['kg','bags','litres','pieces','tonnes']], ['location','Storage location','text'], ['supplier','Supplier','text'], ['unitCost','Unit cost (₹)','number'], ['batch','Batch / lot number','text'], ['expiry','Expiry date','date'], ['reorder','Reorder level','number'] ],
    columns:['item','category','quantity','unit','location','supplier','expiry','reorder'],
    seed:[ {id:'i1',farmId:'f1',item:'Urea fertiliser',category:'Fertiliser',quantity:24,unit:'bags',location:'Main store',supplier:'Kisan Agro',unitCost:267,batch:'UR-26-01',reorder:30}, {id:'i2',farmId:'f1',item:'Wheat seed HD-2967',category:'Seeds',quantity:850,unit:'kg',location:'Seed room',supplier:'National Seeds',unitCost:42,batch:'WS-2967',reorder:200}, {id:'i3',farmId:'f2',item:'Diesel',category:'Fuel',quantity:68,unit:'litres',location:'Fuel shed',reorder:80}, {id:'i4',item:'Hand tools',category:'Tools',quantity:18,unit:'pieces',location:'Shared store',reorder:5} ],
  },
  employees: {
    title:'People', singular:'employee record', description:'Keep your farm team, contacts and wage details organised.', icon:Users, accent:'blue', relation:'required',
    fields:[ ['farmId','Assigned farm','farmRef'], ['name','Full name','text'], ['role','Responsibility','select',['Farm manager','Field supervisor','Field worker','Accountant','Agronomist','Driver','Other']], ['phone','Phone','tel'], ['joined','Joining date','date'], ['email','Email address','email'], ['dailyWage','Daily wage (₹)','number'], ['status','Status','select',['Active','On leave','Inactive']] ],
    columns:['name','role','phone','email','dailyWage','joined','status'],
    seed:[ {id:'e1',farmId:'f1',name:'Ravi Kumar',role:'Farm manager',phone:'+91 98765 43210',joined:'2025-04-12',dailyWage:850,status:'Active'}, {id:'e2',farmId:'f2',name:'Amit Sharma',role:'Field supervisor',phone:'+91 98765 12345',joined:'2025-08-01',dailyWage:700,status:'Active'} ],
  },
  irrigation: {
    title:'Irrigation', singular:'irrigation record', description:'Plan water application and understand usage across your fields.', icon:Droplets, accent:'blue', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['fieldId','Field / plot','fieldRef'], ['method','Method','select',['Drip','Sprinkler','Flood','Rain gun','Other']], ['date','Scheduled date','date'], ['duration','Duration (hours)','number'], ['plannedWater','Planned water (litres)','number'], ['water','Actual water used (litres)','number'], ['source','Water source','select',['Borewell','Canal','Pond','Rainwater']], ['operator','Handled by','text'], ['notes','Notes','text'], ['status','Status','select',['Scheduled','In progress','Completed','Skipped']] ],
    columns:['fieldId','method','date','duration','plannedWater','water','source','operator','status'],
    seed:[ {id:'w1',farmId:'f1',fieldName:'North block',method:'Sprinkler',fieldId:'field-f1-north',date:'2026-12-18',duration:2,plannedWater:13000,water:12000,source:'Borewell',status:'Scheduled'}, {id:'w2',farmId:'f2',fieldName:'East field',method:'Flood',fieldId:'field-f2-east',date:'2026-12-16',duration:3,plannedWater:18000,water:18000,source:'Canal',status:'Completed'} ],
  },
  harvest: {
    title:'Harvest & sales', singular:'harvest record', description:'Record yield, quality, buyers and the money received from each sale.', icon:ShoppingBasket, accent:'amber', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['fieldId','Field / plot','fieldRef'], ['crop','Crop','text'], ['quantity','Quantity','number'], ['unit','Unit','select',['kg','quintal','tonnes','bags']], ['buyer','Buyer','text'], ['grade','Produce grade','select',['A','B','C','Mixed']], ['rate','Rate per unit (₹)','number'], ['invoice','Invoice number','text'], ['amount','Sale amount (₹)','number'], ['receivedAmount','Payment received (₹)','number'], ['date','Date','date'], ['paymentStatus','Payment status','select',['Pending','Partially paid','Paid']], ['status','Status','select',['Planned','Harvested','Sold','Dispatched']] ],
    columns:['crop','fieldId','quantity','unit','buyer','grade','amount','receivedAmount','date','paymentStatus','status'],
    seed:[ {id:'h1',farmId:'f3',crop:'Potato',fieldId:'field-f3-a',fieldName:'Plot A',quantity:42,unit:'quintal',buyer:'Sharma Agro Traders',grade:'A',rate:1155,amount:48510,date:'2026-12-12',status:'Sold',paymentStatus:'Paid',invoice:'SA-2601'} ],
  },
  finance: {
    title:'Finance', singular:'transaction', description:'Understand farm income, expenses and the movement of money.', icon:Wallet, accent:'violet', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['title','Description','text'], ['type','Transaction type','select',['Income','Expense']], ['category','Category','select',['Crop sales','Inputs','Labour','Fuel','Equipment','Irrigation','Transport','Other']], ['amount','Amount (₹)','number'], ['date','Date','date'], ['paymentMethod','Payment method','select',['Cash','Bank transfer','UPI','Cheque','Other']], ['reference','Reference / invoice','text'], ['notes','Notes','text'] ],
    columns:['title','type','category','amount','date','paymentMethod','reference'],
    seed:[ {id:'m1',farmId:'f3',title:'Potato sale · SA-2601',type:'Income',category:'Crop sales',amount:48510,date:'2026-12-12',paymentMethod:'Bank transfer',reference:'SA-2601'}, {id:'m2',farmId:'f1',title:'Fertiliser purchase',type:'Expense',category:'Inputs',amount:12800,date:'2026-12-10',paymentMethod:'UPI',reference:'INV-728'} ],
  },
  equipment: {
    title:'Equipment', singular:'equipment record', description:'Keep machinery, operating hours and upcoming service work visible.', icon:Tractor, accent:'moss', relation:'required',
    fields:[ ['farmId','Assigned farm','farmRef'], ['name','Equipment name','text'], ['type','Type','select',['Tractor','Harvester','Pump','Sprayer','Vehicle','Other']], ['lastService','Last service date','date'], ['nextService','Next service date','date'], ['meterHours','Operating hours','number'], ['fuelType','Fuel / power','select',['Diesel','Petrol','Electric','Other']], ['serviceProvider','Service provider','text'], ['status','Status','select',['Available','In use','Under maintenance']] ],
    columns:['name','type','meterHours','lastService','nextService','fuelType','status'],
    seed:[ {id:'t1',farmId:'f1',name:'Mahindra 575 DI',type:'Tractor',lastService:'2026-10-15',nextService:'2027-01-15',meterHours:1240,fuelType:'Diesel',status:'Available'} ],
  },
  tasks: {
    title:'Tasks', singular:'task', description:'Keep daily work, deadlines and priorities moving in the right direction.', icon:ClipboardList, accent:'blue', relation:'required',
    fields:[ ['farmId','Farm','farmRef'], ['title','Task title','text'], ['assignedEmployeeId','Assigned employee (optional)','employeeRefOptional'], ['due','Due date','date'], ['category','Task category','select',['Field work','Irrigation','Maintenance','Harvest','Procurement','Administration']], ['estimatedHours','Estimated hours','number'], ['recurrence','Repeat','select',['Does not repeat','Daily','Weekly','Monthly']], ['notes','Notes','text'], ['priority','Priority','select',['Low','Medium','High']], ['status','Status','select',['To do','In progress','Completed']] ],
    columns:['title','assigned','category','due','recurrence','priority','status'],
    seed:[ {id:'q1',farmId:'f1',title:'Inspect north wheat field',assigned:'Ravi Kumar',due:'2026-12-18',category:'Field work',priority:'High',status:'To do'}, {id:'q2',farmId:'f2',title:'Review fertiliser stock',assigned:'Amit Sharma',due:'2026-12-19',category:'Procurement',priority:'Medium',status:'In progress'} ],
  },
}
export const initialWeather = { location:'Meerut, Uttar Pradesh', temperature:28, condition:'Sunny', humidity:54, wind:12, rain:10 }
