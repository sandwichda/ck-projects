// Petit Lion Apprend le Français — content data
// All lessons/vocab/sentences live here. The engine (index.html) is content-agnostic:
// add lessons by appending data, no engine changes needed.
//
// vocab img field: {e:"🐱"} emoji, {sw:"#hex"} colour swatch, {t:"12"} big text card
// g: grammatical gender "m"/"f"/null, pos: part of speech
const CONTENT = {

zones: [
  { name: "Le Village", en: "The Village", from: 1,  to: 9,  sky: "#aee3f5", ground: "#8fce6f" },
  { name: "La Ferme",   en: "The Farm",    from: 10, to: 18, sky: "#ffe3a3", ground: "#d9b36c" },
  { name: "La Forêt",   en: "The Forest",  from: 19, to: 27, sky: "#b8e6c8", ground: "#4e9455" }
],

lessons: [
  { id: "l01", title: "Bonjour !", en: "Greetings",
    vocab: ["bonjour","salut","au_revoir","merci","oui","non"],
    sentences: [] },

  { id: "l02", title: "Je m'appelle…", en: "My name is…",
    vocab: ["je_mappelle","comment_tappelles_tu","ca_va_q","ca_va_bien"],
    sentences: ["s_bonjour_leo","s_salut_cava"],
    tip: { en: "« Je m'appelle » literally means “I call myself”. French people say it every time they meet someone new!" } },

  { id: "l03", title: "Un, deux, trois", en: "Numbers 1–5",
    vocab: ["un_n","deux","trois","quatre","cinq"],
    sentences: [] },

  { id: "l04", title: "Six à dix", en: "Numbers 6–10",
    vocab: ["six","sept","huit","neuf","dix"],
    sentences: [] },

  { id: "l05", title: "Les couleurs", en: "Colours",
    vocab: ["rouge","bleu","jaune","vert"],
    sentences: [] },

  { id: "l06", title: "Encore des couleurs", en: "More colours",
    vocab: ["noir","blanc","orange_c","rose","violet","marron"],
    sentences: [],
    tip: { en: "In French, colour words go AFTER the thing: “a black cat” is « un chat noir » — a cat black!" } },

  { id: "l07", title: "Les animaux", en: "Animals",
    vocab: ["cest","le_chat","le_chien","l_oiseau","le_poisson"],
    sentences: ["s_cest_un_chat"],
    tip: { en: "Every French noun is “boy” (le) or “girl” (la). It's not about the animal — the WORD has a gender. « Le chat » even for a girl cat!" } },

  { id: "l08", title: "À la ferme", en: "Farm animals",
    vocab: ["le_cheval","la_vache","le_lapin","la_souris","le_lion"],
    sentences: ["s_cest_un_lion"] },

  { id: "l09", title: "Je suis…", en: "The verb “to be”",
    vocab: ["je_suis","tu_es","il_est","elle_est","petit","grand"],
    sentences: ["s_je_suis_grand","s_chat_petit","s_cheval_grand"],
    tip: { en: "« être » (to be) changes shape: je SUIS, tu ES, il/elle EST. Like I am / you are / he is." } },

  { id: "l10", title: "Miam !", en: "Food",
    vocab: ["le_pain","la_pomme","le_fromage","le_lait"],
    sentences: ["s_fromage_jaune"] },

  { id: "l11", title: "À boire !", en: "Food & drink",
    vocab: ["l_eau","le_jus","le_gateau","la_banane","l_orange"],
    sentences: ["s_banane_jaune"] },

  { id: "l12", title: "J'aime !", en: "Likes & dislikes",
    vocab: ["jaime","je_naime_pas","tu_aimes","il_aime"],
    sentences: ["s_jaime_fromage","s_naime_pas_jus","s_tu_aimes_gateau"],
    tip: { en: "To say you DON'T like something, wrap the verb in ne…pas: je N'aime PAS. The verb gets sandwiched!" } },

  { id: "l13", title: "Ma famille", en: "Family",
    vocab: ["la_maman","le_papa","le_frere","la_soeur"],
    sentences: ["s_jaime_maman"] },

  { id: "l14", title: "Toute la famille", en: "More family",
    vocab: ["la_grand_mere","le_grand_pere","le_bebe","la_famille"],
    sentences: ["s_famille_grande"] },

  { id: "l15", title: "J'ai…", en: "The verb “to have”",
    vocab: ["jai","tu_as","il_a","elle_a"],
    sentences: ["s_jai_un_chien","s_elle_a_pomme","s_tu_as_frere"],
    tip: { en: "« avoir » (to have): j'AI, tu AS, il/elle A. You'll use this one all the time!" } },

  { id: "l16", title: "Onze à vingt", en: "Numbers 11–20",
    vocab: ["onze","douze","treize","quatorze","quinze","seize","dix_sept","dix_huit","dix_neuf","vingt"],
    sentences: [],
    tip: { en: "17, 18, 19 are easy: dix-sept is just “ten-seven”, dix-huit “ten-eight”, dix-neuf “ten-nine”." } },

  { id: "l17", title: "Les vêtements", en: "Clothes",
    vocab: ["le_chapeau","la_robe","les_chaussures","le_pantalon"],
    sentences: ["s_robe_rouge"] },

  { id: "l18", title: "Bien habillé !", en: "More clothes",
    vocab: ["le_manteau","la_chemise","les_chaussettes","le_tee_shirt"],
    sentences: ["s_manteau_bleu"] },

  { id: "l19", title: "Les jours", en: "Days of the week",
    vocab: ["lundi","mardi","mercredi","jeudi","vendredi","samedi","dimanche","aujourdhui"],
    sentences: ["s_cest_lundi"] },

  { id: "l20", title: "Quel temps fait-il ?", en: "Weather",
    vocab: ["il_fait_beau","il_pleut","il_neige","il_fait_chaud","il_fait_froid","le_soleil"],
    sentences: ["s_il_pleut_aujourdhui"] },

  { id: "l21", title: "Je vais…", en: "The verb “to go”",
    vocab: ["je_vais","tu_vas","il_va","l_ecole","la_maison"],
    sentences: ["s_je_vais_ecole","s_il_va_maison"],
    tip: { en: "« aller » (to go): je VAIS, tu VAS, il/elle VA. « à » means “to”: je vais À l'école." } },

  { id: "l22", title: "Je fais…", en: "The verb “to do”",
    vocab: ["je_fais","tu_fais","elle_fait","le_velo","le_sport"],
    sentences: ["s_je_fais_velo","s_elle_fait_sport"],
    tip: { en: "« faire » (to do/make): je FAIS, tu FAIS, il/elle FAIT. French uses it for activities: faire du vélo = to ride a bike." } },

  { id: "l23", title: "Un ou une ?", en: "Articles: a & the",
    vocab: [],
    sentences: [],
    drills: [
      { q: "___ chat",       en: "a cat",        answer: "un",  choices: ["un","une","des"] },
      { q: "___ pomme",      en: "an apple",     answer: "une", choices: ["un","une","des"] },
      { q: "___ chaussures", en: "(some) shoes", answer: "des", choices: ["un","une","des"] },
      { q: "___ robe",       en: "a dress",      answer: "une", choices: ["un","une","des"] },
      { q: "___ chien",      en: "a dog",        answer: "un",  choices: ["un","une","des"] },
      { q: "___ soleil",     en: "the sun",      answer: "le",  choices: ["le","la","les"] },
      { q: "___ maison",     en: "the house",    answer: "la",  choices: ["le","la","les"] },
      { q: "___ chaussettes",en: "the socks",    answer: "les", choices: ["le","la","les"] },
      { q: "___ vache",      en: "the cow",      answer: "la",  choices: ["le","la","les"] },
      { q: "___ fromage",    en: "the cheese",   answer: "le",  choices: ["le","la","les"] }
    ],
    tip: { en: "un/le go with “boy” words, une/la with “girl” words, des/les with more than one. You've been using them all along — now you're the boss of them!" } },

  { id: "l24", title: "Petit ou petite ?", en: "Adjective agreement",
    vocab: ["joli"],
    sentences: [],
    drills: [
      { q: "La souris est ___", en: "The mouse is small",   answer: "petite", choices: ["petit","petite"] },
      { q: "Le chat est ___",   en: "The cat is small",     answer: "petit",  choices: ["petit","petite"] },
      { q: "La vache est ___",  en: "The cow is big",       answer: "grande", choices: ["grand","grande"] },
      { q: "Le cheval est ___", en: "The horse is big",     answer: "grand",  choices: ["grand","grande"] },
      { q: "La robe est ___",   en: "The dress is pretty",  answer: "jolie",  choices: ["joli","jolie"] },
      { q: "Le chapeau est ___",en: "The hat is pretty",    answer: "joli",   choices: ["joli","jolie"] },
      { q: "Elle est ___",      en: "She is big",           answer: "grande", choices: ["grand","grande"] },
      { q: "Il est ___",        en: "He is small",          answer: "petit",  choices: ["petit","petite"] }
    ],
    tip: { en: "Describing a “girl” word? The adjective puts on an -e: petit → petitE, grand → grandE, joli → joliE." } },

  { id: "l25", title: "Nous et vous", en: "We, you & they",
    vocab: ["nous_sommes","vous_etes","ils_sont","nous_avons","ils_ont"],
    sentences: ["s_nous_sommes_grands","s_ils_ont_chien"],
    tip: { en: "Plural people, plural verb: nous SOMMES (we are), vous ÊTES (you all are), ils SONT (they are). And avoir: nous AVONS, ils ONT." } },

  { id: "l26", title: "Des questions !", en: "Asking questions",
    vocab: ["est_ce_que","quest_ce_que_cest","ou_est","voici"],
    sentences: ["s_estceque_fromage","s_ou_est_chat"],
    tip: { en: "Stick « Est-ce que » in front of anything and it becomes a question. Est-ce que tu aimes le fromage ? = Do you like cheese?" } },

  { id: "l27", title: "Le grand voyage !", en: "The big review",
    vocab: [],
    sentences: [],
    finale: true,
    tip: { en: "The final challenge — everything you've learned, all mixed up. Bonne chance, champion !" } }
],

vocab: {
  // L1 — greetings
  bonjour:      { fr: "bonjour",      en: "hello",        img: {e:"👋"},  pos: "interj" },
  salut:        { fr: "salut",        en: "hi",           img: {e:"✌️"},  pos: "interj" },
  au_revoir:    { fr: "au revoir",    en: "goodbye",      img: {e:"🚶👋"},pos: "interj" },
  merci:        { fr: "merci",        en: "thank you",    img: {e:"🙏"},  pos: "interj" },
  oui:          { fr: "oui",          en: "yes",          img: {e:"👍"},  pos: "interj" },
  non:          { fr: "non",          en: "no",           img: {e:"👎"},  pos: "interj" },
  // L2 — introductions
  je_mappelle:            { fr: "je m'appelle",           en: "my name is",       img: {e:"📛"},  pos: "phrase" },
  comment_tappelles_tu:   { fr: "comment t'appelles-tu ?",en: "what's your name?",img: {e:"🧒❓"}, pos: "phrase" },
  ca_va_q:                { fr: "ça va ?",                en: "how are you?",     img: {e:"🙂❓"}, pos: "phrase" },
  ca_va_bien:             { fr: "ça va bien",             en: "I'm doing well",   img: {e:"😄"},  pos: "phrase" },
  // L3 — numbers 1–5
  un_n:    { fr: "un",     en: "one",   img: {t:"1"}, pos: "number" },
  deux:    { fr: "deux",   en: "two",   img: {t:"2"}, pos: "number" },
  trois:   { fr: "trois",  en: "three", img: {t:"3"}, pos: "number" },
  quatre:  { fr: "quatre", en: "four",  img: {t:"4"}, pos: "number" },
  cinq:    { fr: "cinq",   en: "five",  img: {t:"5"}, pos: "number" },
  // L4 — numbers 6–10
  six:     { fr: "six",    en: "six",   img: {t:"6"}, pos: "number" },
  sept:    { fr: "sept",   en: "seven", img: {t:"7"}, pos: "number" },
  huit:    { fr: "huit",   en: "eight", img: {t:"8"}, pos: "number" },
  neuf:    { fr: "neuf",   en: "nine",  img: {t:"9"}, pos: "number" },
  dix:     { fr: "dix",    en: "ten",   img: {t:"10"},pos: "number" },
  // L5/L6 — colours
  rouge:    { fr: "rouge",  en: "red",    img: {sw:"#e0322c"}, pos: "adj" },
  bleu:     { fr: "bleu",   en: "blue",   img: {sw:"#2b6fdd"}, pos: "adj" },
  jaune:    { fr: "jaune",  en: "yellow", img: {sw:"#f5c518"}, pos: "adj" },
  vert:     { fr: "vert",   en: "green",  img: {sw:"#37a34a"}, pos: "adj" },
  noir:     { fr: "noir",   en: "black",  img: {sw:"#26262b"}, pos: "adj" },
  blanc:    { fr: "blanc",  en: "white",  img: {sw:"#f8f8f4"}, pos: "adj" },
  orange_c: { fr: "orange", en: "orange", img: {sw:"#f28c28"}, pos: "adj" },
  rose:     { fr: "rose",   en: "pink",   img: {sw:"#f06fa8"}, pos: "adj" },
  violet:   { fr: "violet", en: "purple", img: {sw:"#8a4fbf"}, pos: "adj" },
  marron:   { fr: "marron", en: "brown",  img: {sw:"#7b4b2a"}, pos: "adj" },
  // L7/L8 — animals
  cest:       { fr: "c'est",      en: "it is",   img: {e:"👉"},  pos: "phrase" },
  le_chat:    { fr: "le chat",    en: "the cat",   img: {e:"🐱"}, g:"m", pos: "noun" },
  le_chien:   { fr: "le chien",   en: "the dog",   img: {e:"🐶"}, g:"m", pos: "noun" },
  l_oiseau:   { fr: "l'oiseau",   en: "the bird",  img: {e:"🐦"}, g:"m", pos: "noun" },
  le_poisson: { fr: "le poisson", en: "the fish",  img: {e:"🐟"}, g:"m", pos: "noun" },
  le_cheval:  { fr: "le cheval",  en: "the horse", img: {e:"🐴"}, g:"m", pos: "noun" },
  la_vache:   { fr: "la vache",   en: "the cow",   img: {e:"🐮"}, g:"f", pos: "noun" },
  le_lapin:   { fr: "le lapin",   en: "the rabbit",img: {e:"🐰"}, g:"m", pos: "noun" },
  la_souris:  { fr: "la souris",  en: "the mouse", img: {e:"🐭"}, g:"f", pos: "noun" },
  le_lion:    { fr: "le lion",    en: "the lion",  img: {e:"🦁"}, g:"m", pos: "noun" },
  // L9 — être + size
  je_suis:  { fr: "je suis",  en: "I am",      img: {e:"🙋"},   pos: "verb" },
  tu_es:    { fr: "tu es",    en: "you are",   img: {e:"👉🧒"}, pos: "verb" },
  il_est:   { fr: "il est",   en: "he is",     img: {e:"👦"},   pos: "verb" },
  elle_est: { fr: "elle est", en: "she is",    img: {e:"👧"},   pos: "verb" },
  petit:    { fr: "petit",    en: "small",     img: {e:"🐜"},   pos: "adj" },
  grand:    { fr: "grand",    en: "big, tall", img: {e:"🦒"},   pos: "adj" },
  // L10/L11 — food & drink
  le_pain:    { fr: "le pain",    en: "the bread",  img: {e:"🥖"}, g:"m", pos: "noun" },
  la_pomme:   { fr: "la pomme",   en: "the apple",  img: {e:"🍎"}, g:"f", pos: "noun" },
  le_fromage: { fr: "le fromage", en: "the cheese", img: {e:"🧀"}, g:"m", pos: "noun" },
  le_lait:    { fr: "le lait",    en: "the milk",   img: {e:"🥛"}, g:"m", pos: "noun" },
  l_eau:      { fr: "l'eau",      en: "the water",  img: {e:"💧"}, g:"f", pos: "noun" },
  le_jus:     { fr: "le jus",     en: "the juice",  img: {e:"🧃"}, g:"m", pos: "noun" },
  le_gateau:  { fr: "le gâteau",  en: "the cake",   img: {e:"🍰"}, g:"m", pos: "noun" },
  la_banane:  { fr: "la banane",  en: "the banana", img: {e:"🍌"}, g:"f", pos: "noun" },
  l_orange:   { fr: "l'orange",   en: "the orange", img: {e:"🍊"}, g:"f", pos: "noun" },
  // L12 — aimer
  jaime:        { fr: "j'aime",        en: "I like",        img: {e:"❤️"},  pos: "verb" },
  je_naime_pas: { fr: "je n'aime pas", en: "I don't like",  img: {e:"💔"},  pos: "verb" },
  tu_aimes:     { fr: "tu aimes",      en: "you like",      img: {e:"🧒❤️"},pos: "verb" },
  il_aime:      { fr: "il aime",       en: "he likes",      img: {e:"👦❤️"},pos: "verb" },
  // L13/L14 — family
  la_maman:      { fr: "la maman",      en: "the mum",         img: {e:"👩"}, g:"f", pos: "noun" },
  le_papa:       { fr: "le papa",       en: "the dad",         img: {e:"👨"}, g:"m", pos: "noun" },
  le_frere:      { fr: "le frère",      en: "the brother",     img: {e:"👦"}, g:"m", pos: "noun" },
  la_soeur:      { fr: "la sœur",       en: "the sister",      img: {e:"👧"}, g:"f", pos: "noun" },
  la_grand_mere: { fr: "la grand-mère", en: "the grandma",     img: {e:"👵"}, g:"f", pos: "noun" },
  le_grand_pere: { fr: "le grand-père", en: "the grandpa",     img: {e:"👴"}, g:"m", pos: "noun" },
  le_bebe:       { fr: "le bébé",       en: "the baby",        img: {e:"👶"}, g:"m", pos: "noun" },
  la_famille:    { fr: "la famille",    en: "the family",      img: {e:"👨‍👩‍👧‍👦"}, g:"f", pos: "noun" },
  // L15 — avoir
  jai:    { fr: "j'ai",   en: "I have",    img: {e:"🙋🎁"}, pos: "verb" },
  tu_as:  { fr: "tu as",  en: "you have",  img: {e:"🧒🎁"}, pos: "verb" },
  il_a:   { fr: "il a",   en: "he has",    img: {e:"👦🎁"}, pos: "verb" },
  elle_a: { fr: "elle a", en: "she has",   img: {e:"👧🎁"}, pos: "verb" },
  // L16 — numbers 11–20
  onze:     { fr: "onze",     en: "eleven",    img: {t:"11"}, pos: "number" },
  douze:    { fr: "douze",    en: "twelve",    img: {t:"12"}, pos: "number" },
  treize:   { fr: "treize",   en: "thirteen",  img: {t:"13"}, pos: "number" },
  quatorze: { fr: "quatorze", en: "fourteen",  img: {t:"14"}, pos: "number" },
  quinze:   { fr: "quinze",   en: "fifteen",   img: {t:"15"}, pos: "number" },
  seize:    { fr: "seize",    en: "sixteen",   img: {t:"16"}, pos: "number" },
  dix_sept: { fr: "dix-sept", en: "seventeen", img: {t:"17"}, pos: "number" },
  dix_huit: { fr: "dix-huit", en: "eighteen",  img: {t:"18"}, pos: "number" },
  dix_neuf: { fr: "dix-neuf", en: "nineteen",  img: {t:"19"}, pos: "number" },
  vingt:    { fr: "vingt",    en: "twenty",    img: {t:"20"}, pos: "number" },
  // L17/L18 — clothes
  le_chapeau:      { fr: "le chapeau",      en: "the hat",      img: {e:"🎩"}, g:"m", pos: "noun" },
  la_robe:         { fr: "la robe",         en: "the dress",    img: {e:"👗"}, g:"f", pos: "noun" },
  les_chaussures:  { fr: "les chaussures",  en: "the shoes",    img: {e:"👟"}, g:"f", pos: "noun" },
  le_pantalon:     { fr: "le pantalon",     en: "the trousers", img: {e:"👖"}, g:"m", pos: "noun" },
  le_manteau:      { fr: "le manteau",      en: "the coat",     img: {e:"🧥"}, g:"m", pos: "noun" },
  la_chemise:      { fr: "la chemise",      en: "the shirt",    img: {e:"👔"}, g:"f", pos: "noun" },
  les_chaussettes: { fr: "les chaussettes", en: "the socks",    img: {e:"🧦"}, g:"f", pos: "noun" },
  le_tee_shirt:    { fr: "le tee-shirt",    en: "the T-shirt",  img: {e:"👕"}, g:"m", pos: "noun" },
  // L19 — days
  lundi:      { fr: "lundi",       en: "Monday",    img: {t:"LUN"}, pos: "noun" },
  mardi:      { fr: "mardi",       en: "Tuesday",   img: {t:"MAR"}, pos: "noun" },
  mercredi:   { fr: "mercredi",    en: "Wednesday", img: {t:"MER"}, pos: "noun" },
  jeudi:      { fr: "jeudi",       en: "Thursday",  img: {t:"JEU"}, pos: "noun" },
  vendredi:   { fr: "vendredi",    en: "Friday",    img: {t:"VEN"}, pos: "noun" },
  samedi:     { fr: "samedi",      en: "Saturday",  img: {t:"SAM"}, pos: "noun" },
  dimanche:   { fr: "dimanche",    en: "Sunday",    img: {t:"DIM"}, pos: "noun" },
  aujourdhui: { fr: "aujourd'hui", en: "today",     img: {e:"📅"},  pos: "adv" },
  // L20 — weather
  il_fait_beau:  { fr: "il fait beau",  en: "it's nice out", img: {e:"🌤️"}, pos: "phrase" },
  il_pleut:      { fr: "il pleut",      en: "it's raining",  img: {e:"🌧️"}, pos: "phrase" },
  il_neige:      { fr: "il neige",      en: "it's snowing",  img: {e:"❄️"},  pos: "phrase" },
  il_fait_chaud: { fr: "il fait chaud", en: "it's hot",      img: {e:"🥵"},  pos: "phrase" },
  il_fait_froid: { fr: "il fait froid", en: "it's cold",     img: {e:"🥶"},  pos: "phrase" },
  le_soleil:     { fr: "le soleil",     en: "the sun",       img: {e:"🌞"}, g:"m", pos: "noun" },
  // L21 — aller
  je_vais:  { fr: "je vais",  en: "I go",      img: {e:"🏃"},   pos: "verb" },
  tu_vas:   { fr: "tu vas",   en: "you go",    img: {e:"🧒🏃"}, pos: "verb" },
  il_va:    { fr: "il va",    en: "he goes",   img: {e:"👦🏃"}, pos: "verb" },
  l_ecole:  { fr: "l'école",  en: "the school",img: {e:"🏫"}, g:"f", pos: "noun" },
  la_maison:{ fr: "la maison",en: "the house", img: {e:"🏠"}, g:"f", pos: "noun" },
  // L22 — faire
  je_fais:   { fr: "je fais",   en: "I do",      img: {e:"🙋🔨"}, pos: "verb" },
  tu_fais:   { fr: "tu fais",   en: "you do",    img: {e:"🧒🔨"}, pos: "verb" },
  elle_fait: { fr: "elle fait", en: "she does",  img: {e:"👧🔨"}, pos: "verb" },
  le_velo:   { fr: "le vélo",   en: "the bike",  img: {e:"🚲"}, g:"m", pos: "noun" },
  le_sport:  { fr: "le sport",  en: "sport",     img: {e:"⚽"}, g:"m", pos: "noun" },
  // L24 — agreement
  joli: { fr: "joli", en: "pretty", img: {e:"✨"}, pos: "adj" },
  // L25 — plural verbs
  nous_sommes: { fr: "nous sommes", en: "we are",    img: {e:"👨‍👧 🟰"}, pos: "verb" },
  vous_etes:   { fr: "vous êtes",   en: "you all are",img: {e:"👉👪"},  pos: "verb" },
  ils_sont:    { fr: "ils sont",    en: "they are",  img: {e:"👥"},    pos: "verb" },
  nous_avons:  { fr: "nous avons",  en: "we have",   img: {e:"👨‍👧🎁"}, pos: "verb" },
  ils_ont:     { fr: "ils ont",     en: "they have", img: {e:"👥🎁"},  pos: "verb" },
  // L26 — questions
  est_ce_que:         { fr: "est-ce que… ?",         en: "(makes a question)", img: {e:"❓"},   pos: "phrase" },
  quest_ce_que_cest:  { fr: "qu'est-ce que c'est ?", en: "what is it?",        img: {e:"🤔❓"}, pos: "phrase" },
  ou_est:             { fr: "où est… ?",             en: "where is…?",         img: {e:"🔍"},   pos: "phrase" },
  voici:              { fr: "voici",                 en: "here is",            img: {e:"🤲"},   pos: "phrase" }
},

sentences: {
  s_bonjour_leo:        { fr: "Bonjour, je m'appelle Léo.",       en: "Hello, my name is Léo.",        tiles: ["Bonjour,","je","m'appelle","Léo."] },
  s_salut_cava:         { fr: "Salut, ça va bien, merci.",        en: "Hi, I'm doing well, thanks.",   tiles: ["Salut,","ça","va","bien,","merci."] },
  s_cest_un_chat:       { fr: "C'est un chat.",                   en: "It's a cat.",                   tiles: ["C'est","un","chat."] },
  s_cest_un_lion:       { fr: "C'est un lion !",                  en: "It's a lion!",                  tiles: ["C'est","un","lion !"] },
  s_je_suis_grand:      { fr: "Je suis grand.",                   en: "I am tall.",                    tiles: ["Je","suis","grand."] },
  s_chat_petit:         { fr: "Le chat est petit.",               en: "The cat is small.",             tiles: ["Le","chat","est","petit."] },
  s_cheval_grand:       { fr: "Le cheval est grand.",             en: "The horse is big.",             tiles: ["Le","cheval","est","grand."] },
  s_fromage_jaune:      { fr: "Le fromage est jaune.",            en: "The cheese is yellow.",         tiles: ["Le","fromage","est","jaune."] },
  s_banane_jaune:       { fr: "La banane est jaune.",             en: "The banana is yellow.",         tiles: ["La","banane","est","jaune."] },
  s_jaime_fromage:      { fr: "J'aime le fromage.",               en: "I like cheese.",                tiles: ["J'aime","le","fromage."] },
  s_naime_pas_jus:      { fr: "Je n'aime pas le jus.",            en: "I don't like juice.",           tiles: ["Je","n'aime","pas","le","jus."] },
  s_tu_aimes_gateau:    { fr: "Tu aimes le gâteau ?",             en: "Do you like cake?",             tiles: ["Tu","aimes","le","gâteau ?"] },
  s_jaime_maman:        { fr: "J'aime maman.",                    en: "I love mum.",                   tiles: ["J'aime","maman."] },
  s_famille_grande:     { fr: "La famille est grande.",           en: "The family is big.",            tiles: ["La","famille","est","grande."] },
  s_jai_un_chien:       { fr: "J'ai un chien.",                   en: "I have a dog.",                 tiles: ["J'ai","un","chien."] },
  s_elle_a_pomme:       { fr: "Elle a une pomme.",                en: "She has an apple.",             tiles: ["Elle","a","une","pomme."] },
  s_tu_as_frere:        { fr: "Tu as un frère ?",                 en: "Do you have a brother?",        tiles: ["Tu","as","un","frère ?"] },
  s_robe_rouge:         { fr: "La robe est rouge.",               en: "The dress is red.",             tiles: ["La","robe","est","rouge."] },
  s_manteau_bleu:       { fr: "J'aime le manteau bleu.",          en: "I like the blue coat.",         tiles: ["J'aime","le","manteau","bleu."] },
  s_cest_lundi:         { fr: "Aujourd'hui, c'est lundi.",        en: "Today is Monday.",              tiles: ["Aujourd'hui,","c'est","lundi."] },
  s_il_pleut_aujourdhui:{ fr: "Il pleut aujourd'hui.",            en: "It's raining today.",           tiles: ["Il","pleut","aujourd'hui."] },
  s_je_vais_ecole:      { fr: "Je vais à l'école.",               en: "I go to school.",               tiles: ["Je","vais","à","l'école."] },
  s_il_va_maison:       { fr: "Il va à la maison.",               en: "He goes home.",                 tiles: ["Il","va","à","la","maison."] },
  s_je_fais_velo:       { fr: "Je fais du vélo.",                 en: "I ride my bike.",               tiles: ["Je","fais","du","vélo."] },
  s_elle_fait_sport:    { fr: "Elle fait du sport.",              en: "She does sport.",               tiles: ["Elle","fait","du","sport."] },
  s_nous_sommes_grands: { fr: "Nous sommes grands.",              en: "We are big.",                   tiles: ["Nous","sommes","grands."] },
  s_ils_ont_chien:      { fr: "Ils ont un chien.",                en: "They have a dog.",              tiles: ["Ils","ont","un","chien."] },
  s_estceque_fromage:   { fr: "Est-ce que tu aimes le fromage ?", en: "Do you like cheese?",           tiles: ["Est-ce que","tu","aimes","le","fromage ?"] },
  s_ou_est_chat:        { fr: "Où est le chat ?",                 en: "Where is the cat?",             tiles: ["Où","est","le","chat ?"] }
}
};
