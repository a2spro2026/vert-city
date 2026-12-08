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
    @vite(['resources/css/app.css', 'resources/js/main.jsx'])
</head>
<body class="antialiased bg-slate-50">
    <div id="root" class="min-h-full bg-slate-50"></div>
    <script>
        (function () {
            try {
                var dark = localStorage.getItem('batixpert_theme') === 'dark';
                if (dark) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.backgroundColor = '#020617';
                    document.body.style.backgroundColor = '#020617';
                    document.getElementById('root').style.backgroundColor = '#020617';
                }
            } catch (e) {}
        })();
    </script>
</body>
</html>
