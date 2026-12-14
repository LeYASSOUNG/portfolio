<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>CV - Diarrassouba Yassoungo</title>
    <style>
        @page {
            margin: 18px 24px;
        }
        body {
            font-family: 'Helvetica', 'Arial', sans-serif;
            color: #333;
            line-height: 1.5;
            margin: 0;
            padding: 20px;
        }
        h1, h2, h3 {
            color: #1f2937;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 20px;
            margin-bottom: 20px;
        }
        .header h1 {
            margin: 0;
            font-size: 28px;
            color: #4f46e5;
        }
        .header p {
            margin: 5px 0;
            font-size: 16px;
            color: #4b5563;
        }
        .contact-info {
            font-size: 14px;
            color: #6b7280;
            margin-top: 10px;
        }
        .section {
            margin-bottom: 25px;
        }
        .section h2 {
            border-bottom: 1px solid #d1d5db;
            padding-bottom: 5px;
            font-size: 20px;
            color: #374151;
            text-transform: uppercase;
        }
        .item {
            margin-bottom: 14px;
            page-break-inside: avoid;
        }
        .item-title {
            font-weight: bold;
            font-size: 16px;
            color: #111827;
        }
        .item-date {
            font-size: 14px;
            color: #6b7280;
            float: right;
        }
        .item-subtitle {
            font-style: italic;
            color: #4b5563;
            margin-bottom: 5px;
        }
        .item-desc {
            font-size: 14px;
            color: #4b5563;
        }
        .skills-container {
            width: 100%;
        }
        .skill-item {
            display: inline-block;
            width: 48%;
            margin-bottom: 8px;
            font-size: 14px;
        }
        .skill-name {
            font-weight: bold;
        }
        .skill-level {
            color: #6b7280;
        }
        .clear {
            clear: both;
        }
    </style>
</head>
<body>

    <div class="header">
        <h1>YASSOUNGO YOUSSOUF DIARRASSOUBA</h1>
        <p>Développeur Web Full Stack · Diplômé Licence MIAGE</p>
        <div class="contact-info">
            +225 07 49 67 90 02 | +225 01 52 52 26 28 | Côte d'Ivoire<br>
            <a href="mailto:diarrassoubayassoungo33@gmail.com" style="color:#4f46e5;text-decoration:none;">diarrassoubayassoungo33@gmail.com</a> |
            <a href="https://leyassoung-portfolio.vercel.app" style="color:#4f46e5;text-decoration:none;">Portfolio</a> |
            <a href="https://github.com/LeYASSOUNG" style="color:#4f46e5;text-decoration:none;">GitHub</a> |
            <a href="https://www.linkedin.com/in/yassoungo-youssouf-diarrassouba-0b7037306" style="color:#4f46e5;text-decoration:none;">LinkedIn</a>
        </div>
    </div>

    <div class="section">
        <h2>Profil</h2>
        <p class="item-desc">
            Développeur web full-stack diplômé d'une licence MIAGE de l'Université Polytechnique de Bingerville. Je conçois des applications web de bout en bout, de l'interface à la logique métier, avec une attention particulière à l'expérience utilisateur et à la qualité technique.
        </p>
    </div>

    <div class="section">
        <h2>Expériences Professionnelles</h2>
        @foreach($experiences as $exp)
        <div class="item">
            <div>
                <span class="item-title">{{ $exp->title }}</span>
                <span class="item-date">{{ $exp->start_date }}{{ $exp->start_date ? ' - ' . ($exp->end_date ?: 'Présent') : '' }}</span>
                <div class="clear"></div>
            </div>
            <div class="item-subtitle">{{ $exp->company }}</div>
            <div class="item-desc">{{ $exp->description }}</div>
        </div>
        @endforeach
    </div>

    @if(!empty($certificates) && count($certificates) > 0)
    <div class="section">
        <h2>Certifications</h2>
        @foreach($certificates as $cert)
        <div class="item">
            <div>
                <span class="item-title">{{ $cert->title }}</span>
                <span class="item-date">{{ $cert->issued_at ? $cert->issued_at->format('m/Y') : '' }}</span>
                <div class="clear"></div>
            </div>
            <div class="item-subtitle">{{ $cert->issuer }}</div>
            @if($cert->description)
            <div class="item-desc">{{ $cert->description }}</div>
            @endif
        </div>
        @endforeach
    </div>
    @endif

    @if(!empty($projects) && count($projects) > 0)
    <div class="section">
        <h2>Projets Clés</h2>
        @foreach($projects as $proj)
        <div class="item">
            <div>
                <span class="item-title">{{ $proj->title }}</span>
                @if($proj->link)
                <span class="item-date"><a href="{{ $proj->link }}" style="color:#4f46e5;text-decoration:none;">{{ parse_url($proj->link, PHP_URL_HOST) ?: 'Voir' }}</a></span>
                @endif
                <div class="clear"></div>
            </div>
            @if($proj->description)
            <div class="item-desc">{{ \Illuminate\Support\Str::limit($proj->description, 220) }}</div>
            @endif
        </div>
        @endforeach
    </div>
    @endif

    <div class="section">
        <h2>Compétences Techniques</h2>
        <div class="skills-container">
            @foreach($skills as $skill)
            <div class="skill-item">
                <span class="skill-name">{{ $skill->name }}</span>
                <span class="skill-level">({{ $skill->level }}%) - {{ $skill->category ?? 'Tech' }}</span>
            </div>
            @endforeach
        </div>
    </div>

    <div class="section">
        <h2>Formations</h2>
        <div class="item">
            <div>
                <span class="item-title">Licence MIAGE</span>
                <span class="item-date">2023 - 2026</span>
                <div class="clear"></div>
            </div>
            <div class="item-subtitle">Université Polytechnique de Bingerville (UPB)</div>
        </div>
        <div class="item">
            <div>
                <span class="item-title">Baccalauréat Série D</span>
                <span class="item-date">2022 - 2023</span>
                <div class="clear"></div>
            </div>
            <div class="item-subtitle">Lycée Moderne de Tiassalé</div>
        </div>
    </div>

    <div class="section">
        <h2>Langues</h2>
        <div class="item-desc">
            <strong>Français</strong> : Langue maternelle &nbsp;|&nbsp; <strong>Anglais</strong> : Intermédiaire (technique)
        </div>
    </div>

</body>
</html>
