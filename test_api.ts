const GOOGLE_API_KEY = 'AIzaSyCD1gn1taJrtXgxTcZw_xhuakiExuIugo4';

async function test() {
    const address = 'Zona 10 Guatemala';
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();
    console.log('Status:', data.status);
    if (data.error_message) console.log('Error:', data.error_message);
    if (data.results && data.results[0]) {
        console.log('Location:', data.results[0].geometry.location);
    }
}
test();
