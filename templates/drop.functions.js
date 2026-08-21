var dropId, dropUrl;
function trackCTAClick() {
    if (!dropId) return;
    const payload = JSON.stringify({ productId: dropId });
    navigator.sendBeacon
        ? navigator.sendBeacon('/api/analytics.php?action=click', payload)
        : fetch('/api/analytics.php?action=click', { method:'POST', body: payload, keepalive: true });
}
function shareFacebook() {
    if (!dropUrl) return;
    window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(dropUrl), '_blank', 'width=600,height=400');
}
function _showToast(msg, icon = 'ph-check-circle', color = '#00C86E') {
    let t = document.getElementById('drop-toast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'drop-toast';
        t.style.cssText = 'position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%) translateY(20px);background:#111;border:1px solid #2a2a2a;color:#ccc;padding:0.7rem 1.2rem;border-radius:6px;font-family:Outfit,sans-serif;font-size:0.78rem;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;display:flex;align-items:center;gap:0.5rem;opacity:0;transition:opacity 0.25s,transform 0.25s;z-index:9999;white-space:nowrap;pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,0.7);';
        document.body.appendChild(t);
    }
    t.innerHTML = '<i class="ph ' + icon + '" style="color:' + color + ';font-size:1rem;"></i>' + msg.replace(/[&<>"']/g, function(m) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m] || m; });
    t.style.borderColor = color + '33';
    t.style.opacity = '1';
    t.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(t._timer);
    t._timer = setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translateX(-50%) translateY(10px)';
    }, 2800);
}
function shareInstagram() {
    copyLink(true);
    _showToast('Link copiado! Pegalo en tu historia de Instagram.', 'ph-instagram-logo', '#E1306C');
}
function shareTikTok() {
    copyLink(true);
    _showToast('Link copiado! Pegalo en tu descripcion de TikTok.', 'ph-tiktok-logo', '#69C9D0');
}
function copyLink(silent = false) {
    if (!dropUrl) return;
    const text = dropUrl;
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function() { if (!silent) _showCopied(); }).catch(function(){});
    } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        try { document.execCommand('copy'); } catch(e){}
        document.body.removeChild(ta);
        if (!silent) _showCopied();
    }
}
function _showCopied() {
    const btn = document.getElementById('btn-copy-link');
    if (!btn) return;
    const orig = btn.innerHTML;
    btn.innerHTML = '<i class="ph ph-check"></i> Copiado!';
    btn.style.borderColor = '#00CC66';
    btn.style.color = '#00CC66';
    setTimeout(function() { btn.innerHTML = orig; btn.style.borderColor = ''; btn.style.color = ''; }, 2500);
    _showToast('Link copiado al portapapeles!', 'ph-link', '#00C86E');
}
