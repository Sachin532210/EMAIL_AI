from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api", tags=["erp"])

@router.get("/po/status/{po_number}")
def get_po_status(po_number: str):
    # Dummy ERP lookup logic
    if not po_number.startswith("PO-"):
        raise HTTPException(status_code=400, detail="Invalid PO Number format")
    return {"po_number": po_number, "status": "Approved", "amount": 5000.00}

@router.get("/invoice/status/{invoice_number}")
def get_invoice_status(invoice_number: str):
    # Dummy ERP lookup logic
    return {"invoice_number": invoice_number, "status": "Paid", "dueDate": "2026-07-01"}

@router.get("/leave/balance/{employee_id}")
def get_leave_balance(employee_id: str):
    # Dummy ERP lookup logic
    return {"employee_id": employee_id, "annual_leave_days": 14, "sick_leave_days": 5}
