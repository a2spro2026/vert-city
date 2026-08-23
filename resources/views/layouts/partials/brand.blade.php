@php
    $tone = $tone ?? 'light';
    $size = $size ?? 'md';
    $showTagline = $showTagline ?? false;
    $showWordmark = $showWordmark ?? true;
    $sizes = [
        'sm' => ['mark' => 'h-10 max-w-[130px]', 'text' => 'text-xl', 'gap' => 'gap-3'],
        'md' => ['mark' => 'h-14 max-w-[180px]', 'text' => 'text-2xl', 'gap' => 'gap-3.5'],
        'lg' => ['mark' => 'h-16 max-w-[220px]', 'text' => 'text-3xl', 'gap' => 'gap-4'],
    ];
    $s = $sizes[$size] ?? $sizes['md'];
    if (! $showWordmark) {
        $s['mark'] = match ($size) {
            'sm' => 'h-11 max-w-[150px]',
            'lg' => 'h-[4.5rem] max-w-[240px]',
            default => 'h-16 max-w-[210px]',
        };
    }
@endphp

<a href="{{ $href ?? route('home') }}" class="brand-lockup brand-lockup--{{ $tone }} inline-flex items-center {{ $s['gap'] }} {{ $class ?? '' }}">
    <span class="brand-emblem brand-emblem--wide {{ $s['mark'] }} shrink-0">
        <img src="{{ asset('images/hassouni-logo.png') }}?v={{ filemtime(public_path('images/hassouni-logo.png')) }}" alt="Hassouni Groupe Immobilier" class="h-full w-auto max-w-full object-contain" width="1024" height="682">
    </span>
    @if ($showWordmark)
        <span class="leading-tight">
            <span class="brand-wordmark font-display {{ $s['text'] }} font-bold tracking-[0.08em]">
                HASSOUNI<span class="brand-wordmark-accent">-GROUPE</span>
            </span>
            @if ($showTagline)
                <span class="brand-tagline mt-0.5 block text-[10px] font-medium tracking-[0.18em] uppercase">Promotion immobilière</span>
            @endif
        </span>
    @endif
</a>
