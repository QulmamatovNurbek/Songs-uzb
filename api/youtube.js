export default async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');

    const query = req.query.q;
    if (!query) {
        return res.status(400).json({ error: 'q parametri kerak' });
    }

    try {
        const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query);
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });

        const html = await response.text();
        const matches = html.match(/"videoId":"([a-zA-Z0-9_\-]{11})"/g);

        if (!matches || matches.length === 0) {
            return res.status(200).json({ videos: [] });
        }

        // Unikal video ID larni olish
        const seen = {};
        const videos = [];
        for (let i = 0; i < matches.length && videos.length < 5; i++) {
            const m = matches[i].match(/"videoId":"([a-zA-Z0-9_\-]{11})"/);
            if (m && !seen[m[1]]) {
                seen[m[1]] = true;
                videos.push(m[1]);
            }
        }

        return res.status(200).json({ videos: videos });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
}
