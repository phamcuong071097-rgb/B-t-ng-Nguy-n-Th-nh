(function(root){
const keys={
 beton_equipment_master_v1:{module:'equipment',kind:'assets'},
 beton_equipment_operations_v1:{module:'equipment',kind:'operations'},
 beton_legal_records_v1:{module:'equipment'},beton_legal_appointments:{module:'equipment'},beton_legal_history:{module:'equipment'},
 beton_purchase_orders:{module:'procurement'},
 beton_asset_maintenance_boms:{module:'maintenance',kind:'assetMap'},beton_maintenance_bom:{module:'maintenance',kind:'assetMap'},beton_maintenance_logs:{module:'maintenance'},
 beton_station_master_v1:{module:'equipment',kind:'stations',adminWrite:true},beton_admin_plants_v1:{module:'equipment',kind:'stations',adminWrite:true},beton_stations_cache:{module:'equipment',kind:'stations',adminWrite:true},
 beton_sales_module_v2:{module:'sales',kind:'object'},beton_admin_sales_cost_types_v1:{module:'sales',adminWrite:true},beton_legal_settings_v1:{module:'equipment',kind:'settings',adminWrite:true}
};
const datasets={inventory:['warehouses','materials','mixDesigns','transfers','stocktakes','inventoryBalances','materialVariance','receiptSlips','issueSlips','concreteGrades'],procurement:['suppliers'],finance:['bankAccounts','salesInvoices','purchaseInvoices','receipts','payments','cashflowPlans','arAging','apAging','cashflow3Months'],hr:['employees','outputRates','payroll'],reports:['ceoOverview','profitByStation']};
for(const[module,names]of Object.entries(datasets))for(const dataset of names)keys['beton_dataset_'+dataset.toLowerCase()]={module,dataset,kind:['materials','mixDesigns','concreteGrades'].includes(dataset)?'catalog':undefined};
if(typeof module!=='undefined')module.exports=keys;else root.BTNT_SHARED_KEYS=keys;
})(typeof window!=='undefined'?window:globalThis);
