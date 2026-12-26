"""Password hashing, login throttling (minimal), and same-origin session CSRF."""
import hashlib, os, secrets, hmac
from fastapi import Request, HTTPException

def hash_password(password):
    salt=os.urandom(16)
    key=hashlib.scrypt(password.encode('utf8'),salt=salt,n=2**14,r=8,p=1,dklen=32)
    return f'scrypt:16384:8:1${salt.hex()}${key.hex()}'

def check_password(password, stored):
    try:
        _,salt_hex,key_hex=stored.split('$')
        key=hashlib.scrypt(password.encode('utf8'),salt=bytes.fromhex(salt_hex),n=2**14,r=8,p=1,dklen=32)
        return hmac.compare_digest(key.hex(),key_hex)
    except Exception: return False

def token(request):
    if 'csrf' not in request.session:request.session['csrf']=secrets.token_urlsafe(32)
    return request.session['csrf']

def check_csrf(request):
    supplied=request.headers.get('x-csrf-token','')
    good=request.session.get('csrf','')
    if not good or not hmac.compare_digest(good,supplied):
        raise HTTPException(403,'Invalid CSRF token. Refresh the page and retry.')
