<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#0C3D2E">
    <meta name="description" content="GR-HASSOUNI — société de bâtiment reconnue sur le marché marocain.">
    <link rel="manifest" href="/manifest.json">
    <link rel="preconnect" href="https://fonts.bunny.net" crossorigin>
    <link rel="stylesheet" href="https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap" media="print" onload="this.media='all'">
    <noscript><link rel="stylesheet" href="https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap"></noscript>
    <title>GR-HASSOUNI — Société de bâtiment</title>
    <link rel="preload" as="image" href="/images/landing/hero.jpg">
    @vite(['resources/css/app.css', 'resources/js/main.jsx'])
</head>
<body class="antialiased" style="background-color:#06281e">
    <div id="root" class="min-h-full" style="background-color:#06281e"></div>
    <script>
        (function () {
            try {
                var authed = !!sessionStorage.getItem('batixpert_token');
                var onLogin = location.pathname.indexOf('/login') !== -1;
                // Première peinture = hero landing (évite flash slate / ancienne image).
                if (!authed || onLogin) {
                    var shell = 'url(\'/images/landing/hero.jpg\') center/cover no-repeat #06281e';
                    document.documentElement.style.background = shell;
                    document.body.style.background = shell;
                    document.getElementById('root').style.background = shell;
                    return;
                }
                var dark = localStorage.getItem('batixpert_theme') === 'dark';
                if (dark) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.backgroundColor = '#020617';
                    document.body.style.backgroundColor = '#020617';
                    document.getElementById('root').style.backgroundColor = '#020617';
                } else {
                    document.documentElement.style.backgroundColor = '#f8fafc';
                    document.body.style.backgroundColor = '#f8fafc';
                    document.getElementById('root').style.backgroundColor = '#f8fafc';
                }
            } catch (e) {}
        })();
    </script>
</body>
</html>
