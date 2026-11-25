import logging
import json
import sys

def setup_audit_logger():
    logger = logging.getLogger('audit')
    logger.setLevel(logging.INFO)
    handler = logging.StreamHandler(sys.stdout)
    formatter = logging.Formatter('%(message)s')
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    return logger

audit_logger = setup_audit_logger()
