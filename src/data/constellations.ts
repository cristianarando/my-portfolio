// Authentic astronomical constellations with real celestial geometries and lore
export interface ConstellationData {
  latin: string;
  alpha: string;
  meaning: Record<string, string>;
  history: Record<string, string>;
  stars: Array<[number, number]>;
  lines: Array<[number, number]>;
  anchorIndex: number;
}

export const CONSTELLATIONS: Record<string, ConstellationData> = {
  languages: {
    latin: "CYGNUS",
    alpha: "Deneb",
    meaning: {
      es: "Cruz del Norte",
      en: "Northern Cross",
      de: "Kreuz des Nordens",
      ja: "北十字・白鳥座",
      ru: "Северный Крест",
    },
    history: {
      es: "Faro milenario en la Vía Láctea con Deneb. Simboliza los lenguajes que estructuran la navegación del código.",
      en: "Millenary Milky Way beacon led by Deneb. Symbolizes languages that structure codebase navigation.",
      de: "Jahrtausendealter Wegweiser der Milchstraße mit Deneb. Symbolisiert Sprachen, die die Codenavigation strukturieren.",
      ja: "デネブと共に天の川を導く道標。コードの航海を構造化する言語を象徴。",
      ru: "Вековой ориентир Млечного Пути с Денебом. Символизирует языки, структурирующие код.",
    },
    stars: [
      [112, 18], // 0: Deneb (Tail)
      [76, 38], // 1: Sadr (Center)
      [34, 60], // 2: Albireo (Head)
      [98, 62], // 3: Gienah (Left Wing)
      [54, 16], // 4: Rukhba (Right Wing)
    ],
    lines: [
      [0, 1],
      [1, 2],
      [4, 1],
      [1, 3],
    ],
    anchorIndex: 0,
  },
  frontend: {
    latin: "LYRA",
    alpha: "Vega",
    meaning: {
      es: "La Lira Celeste",
      en: "Celestial Lyre",
      de: "Himmlische Leier",
      ja: "こと座・竪琴",
      ru: "Небесная Лира",
    },
    history: {
      es: "Porta a Vega, la primera estrella fotografiada en 1850. Simboliza la armonía visual y sensorial del Frontend.",
      en: "Houses Vega, the first star ever photographed in 1850. Symbolizes visual harmony and frontend beauty.",
      de: "Beherbergt Wega, den ersten 1850 fotografierten Stern. Symbolisiert visuelle Harmonie im Frontend.",
      ja: "1850年に人類が初撮影した星ベガを擁す。フロントエンドの調和と美を象徴。",
      ru: "Содержит Вегу, первую сфотографированную звезду в 1850 году. Символизирует визуальную гармонию интерфейса.",
    },
    stars: [
      [96, 14], // 0: Vega
      [116, 20], // 1: Epsilon
      [86, 34], // 2: Zeta
      [104, 38], // 3: Delta
      [72, 60], // 4: Sheliak
      [90, 66], // 5: Sulafat
    ],
    lines: [
      [0, 1],
      [0, 2],
      [2, 3],
      [2, 4],
      [4, 5],
      [5, 3],
    ],
    anchorIndex: 0,
  },
  backend: {
    latin: "URSA MAJOR",
    alpha: "Dubhe & Merak",
    meaning: {
      es: "El Gran Carro",
      en: "The Great Bear",
      de: "Der Große Wagen",
      ja: "北斗七星・大熊座",
      ru: "Большая Медведица",
    },
    history: {
      es: "Eje circumpolar inamovible que señala a Polaris. Simboliza los motores de Backend que sostienen todo el sistema.",
      en: "Immovable circumpolar anchor pointing to Polaris. Symbolizes robust backend engines sustaining the system.",
      de: "Unverrückbarer zirkumpolarer Anker zum Polarstern. Symbolisiert stabile Backend-Systeme.",
      ja: "北極星を指し示す不変の極軸。システムを支えるバックエンドの堅牢性を象徴。",
      ru: "Неподвижный циркумполярный якорь, указывающий на Полярную звезду. Символизирует мощный бэкенд.",
    },
    stars: [
      [18, 22], // 0: Alkaid
      [38, 30], // 1: Mizar
      [58, 38], // 2: Alioth
      [78, 42], // 3: Megrez
      [76, 64], // 4: Phecda
      [108, 62], // 5: Merak
      [114, 38], // 6: Dubhe
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 6],
      [6, 5],
      [5, 4],
      [4, 3],
    ],
    anchorIndex: 6,
  },
  databases: {
    latin: "CASSIOPEIA",
    alpha: "Schedar",
    meaning: {
      es: "La Corona en W",
      en: "The Polar Throne",
      de: "Der Thron in W",
      ja: "カシオペヤ座・W",
      ru: "Полярный Трон",
    },
    history: {
      es: "Inconfundible W polar rica en memoria estelar y supernovas. Simboliza la persistencia y arquitectura de bases de datos.",
      en: "Unmistakable polar W rich in supernova remnants. Symbolizes structured storage and database persistence.",
      de: "Unverkennbares polares W voller Supernova-Überreste. Symbolisiert strukturierte Datenpersistenz.",
      ja: "超新星残骸を宿す不変のW字。構造化データベースと永続性を象徴。",
      ru: "Узнаваемая полярная W, хранящая остатки сверхновых. Символизирует персистентность данных.",
    },
    stars: [
      [22, 26], // 0: Caph
      [46, 56], // 1: Schedar
      [72, 28], // 2: Gamma
      [98, 58], // 3: Ruchbah
      [122, 34], // 4: Segin
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    anchorIndex: 1,
  },
  devops: {
    latin: "ORION",
    alpha: "Alnilam",
    meaning: {
      es: "Cinturón de Orión",
      en: "Orion's Belt",
      de: "Gürtel des Orion",
      ja: "オリオン座・三ツ星",
      ru: "Пояс Ориона",
    },
    history: {
      es: "Alineación sincrónica milimétrica visible en ambos hemisferios. Simboliza la orquestación y pipelines de DevOps.",
      en: "Millimetric alignment visible across hemispheres. Symbolizes DevOps orchestration and precision delivery.",
      de: "Millimetergenaue Ausrichtung über beide Hemisphären. Symbolisiert präzise DevOps-Orchestrierung.",
      ja: "両半球から見渡せる精密な同期整列。DevOpsの自動化とパイプラインを象徴。",
      ru: "Сверхточная синхронная линия, видимая в обоих полушариях. Символизирует оркестрацию DevOps.",
    },
    stars: [
      [46, 16], // 0: Betelgeuse
      [94, 18], // 1: Bellatrix
      [60, 40], // 2: Alnitak
      [70, 40], // 3: Alnilam
      [80, 40], // 4: Mintaka
      [50, 66], // 5: Saiph
      [92, 64], // 6: Rigel
    ],
    lines: [
      [0, 1],
      [0, 2],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [4, 6],
      [5, 6],
    ],
    anchorIndex: 3,
  },
  security: {
    latin: "DRACO",
    alpha: "Eltanin",
    meaning: {
      es: "El Guardián Insomne",
      en: "The Vigilant Dragon",
      de: "Wachsamer Drache",
      ja: "りゅう座・守護星",
      ru: "Дракон-Страж",
    },
    history: {
      es: "Guardián milenario que envuelve el polo norte celeste. Simboliza la defensa perimetral y monitoreo 24/7 de Seguridad.",
      en: "Sleepless dragon encircling the north celestial pole. Symbolizes 24/7 perimeter defense and vigilance.",
      de: "Schlafloser Wächter um den Himmelsnordpol. Symbolisiert 24/7-Perimeterschutz und Sicherheit.",
      ja: "天の北極を巡る不眠の守護竜。境界防御と継続的セキュリティ監視を象徴。",
      ru: "Неусыпный страж, обвивающий северный полюс неба. Символизирует защиту периметра 24/7.",
    },
    stars: [
      [120, 18], // 0: Eltanin (Head)
      [104, 14], // 1: Rastaban
      [98, 28], // 2: Grumium
      [116, 32], // 3: Kuma
      [80, 26], // 4: Nodus II
      [62, 42], // 5: Tyl
      [42, 36], // 6: Aldhibah
      [22, 58], // 7: Thuban
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [2, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ],
    anchorIndex: 0,
  },
  ai: {
    latin: "PEGASUS",
    alpha: "51 Pegasi",
    meaning: {
      es: "El Cuadrante Alado",
      en: "The Winged Steed",
      de: "Das geflügelte Ross",
      ja: "ペガスス座・大四辺形",
      ru: "Крылатый Пегас",
    },
    history: {
      es: "Hogar del primer exoplaneta descubierto (51 Pegasi). Simboliza los horizontes cognitivos de la Inteligencia Artificial.",
      en: "Home to humanity's first discovered exoplanet (51 Pegasi). Symbolizes AI cognition and new frontiers.",
      de: "Heimat des ersten entdeckten Exoplaneten (51 Pegasi). Symbolisiert neue kognitive Horizonte der KI.",
      ja: "人類初の系外惑星（51ペガスス）が発見された地。AIと自律型エージェントの新たな地平を象徴。",
      ru: "Дом первой открытой экзопланеты (51 Пегаса). Символизирует автономный когнитивный ИИ.",
    },
    stars: [
      [50, 20], // 0: Scheat
      [104, 18], // 1: Alpheratz
      [44, 56], // 2: Markab
      [96, 60], // 3: Algenib
      [22, 34], // 4: Homam
      [16, 64], // 5: Enif
    ],
    lines: [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
      [0, 4],
      [2, 5],
    ],
    anchorIndex: 1,
  },
  "soft-skills": {
    latin: "AQUILA",
    alpha: "Altair",
    meaning: {
      es: "El Águila de Altair",
      en: "The Navigating Eagle",
      de: "Der Adler von Altair",
      ja: "わし座・アルタイル",
      ru: "Орёл Альтаира",
    },
    history: {
      es: "Porta a Altair, faro de navegación con visión panorámica. Simboliza la comunicación asertiva, empatía y liderazgo.",
      en: "Bears Altair, navigational beacon with panoramic sight. Symbolizes assertive communication, empathy, and leadership.",
      de: "Trägt Altair, Navigationsleuchtfeuer mit Weitblick. Symbolisiert Führungskraft, Empathie und Kommunikation.",
      ja: "広大な視野を持つ航海標アルタイルを宿す。共感力、リーダーシップ、明晰なコミュニケーションを象徴。",
      ru: "Несёт Альтаир, навигационный маяк с панорамным обзором. Символизирует эмпатию, лидерство и коммуникацию.",
    },
    stars: [
      [70, 36], // 0: Altair
      [60, 22], // 1: Tarazed
      [80, 50], // 2: Alshain
      [32, 28], // 3: Left Wing
      [112, 30], // 4: Right Wing
      [70, 68], // 5: Tail
    ],
    lines: [
      [1, 0],
      [0, 2],
      [3, 0],
      [0, 4],
      [0, 5],
    ],
    anchorIndex: 0,
  },
};
