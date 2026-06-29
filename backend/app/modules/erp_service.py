import re
from typing import List, Dict, Any

class ERPService:
    def __init__(self):
        # Regex to identify typical structural references like 'PO-123456'
        self.po_pattern = re.compile(r'\bPO-\d{6}\b')
        self.invoice_pattern = re.compile(r'\bINV-\d{6}\b')

    def extract_erp_references(self, email_body: str) -> Dict[str, List[str]]:
        """
        Extract ERP references from an email body using regex.
        """
        pos = self.po_pattern.findall(email_body)
        invoices = self.invoice_pattern.findall(email_body)

        return {
            "purchase_orders": list(set(pos)),
            "invoices": list(set(invoices))
        }

    # You would typically add methods here to call the internal ERP APIs 
    # to fetch live data about these extracted references.
