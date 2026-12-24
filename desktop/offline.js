const site = new URLSearchParams(location.search).get('site');
document.getElementById('retry').href = site;
window.addEventListener('online', () => location.assign(site));
