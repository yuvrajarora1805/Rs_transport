import { apiFetch } from '../../lib/api';
import { MultiTruckRow } from './MultiTruckRowCard';

interface SingleTruckPayload {
  truckId: string;
  bales?: string;
  driverMobile?: string;
  slipImage?: string;
}

interface CommonPayload {
  date: string;
  srNo?: string;
  loadingPlace?: string;
  sourceId: string;
  destination?: string;
  remarks?: string;
  material?: string;
  companyCode: string;
}

export async function submitDispatch({
  isMultiMode,
  commonForm,
  singleTruck,
  multiTrucks,
  companyCode,
}: {
  isMultiMode: boolean;
  commonForm: CommonPayload;
  singleTruck: SingleTruckPayload;
  multiTrucks: MultiTruckRow[];
  companyCode: string;
}) {
  if (isMultiMode) {
    const validRows = multiTrucks.filter((r) => r.truckId);
    if (validRows.length === 0) throw new Error('Please select at least one truck');
    const payload = validRows.map((r) => ({
      date: commonForm.date,
      srNo: commonForm.srNo || undefined,
      loadingPlace: commonForm.loadingPlace || undefined,
      sourceId: commonForm.sourceId,
      destination: commonForm.destination || undefined,
      remarks: commonForm.remarks || undefined,
      material: commonForm.material || 'Cotton Bales',
      truckId: r.truckId,
      bales: r.bales ? Number(r.bales) : undefined,
      driverMobile: r.driverMobile || undefined,
      slipImage: r.slipImage || undefined,
      companyCode,
    }));
    await apiFetch('/dispatches', { method: 'POST', body: JSON.stringify(payload) });
  } else {
    if (!singleTruck.truckId) throw new Error('Please select a truck');
    await apiFetch('/dispatches', {
      method: 'POST',
      body: JSON.stringify({
        date: commonForm.date,
        srNo: commonForm.srNo || undefined,
        loadingPlace: commonForm.loadingPlace || undefined,
        sourceId: commonForm.sourceId,
        destination: commonForm.destination || undefined,
        remarks: commonForm.remarks || undefined,
        material: commonForm.material || 'Cotton Bales',
        truckId: singleTruck.truckId,
        bales: singleTruck.bales ? Number(singleTruck.bales) : undefined,
        driverMobile: singleTruck.driverMobile || undefined,
        slipImage: singleTruck.slipImage || undefined,
        companyCode,
      }),
    });
  }
}
