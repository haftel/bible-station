#!/usr/bin/env python3
"""
Generates per-book chapter guides (summary + historicalContext + verseCount)
for all 66 books (1,189 chapters) into public/data/chapter-guides/<BOOK_ID>.json.
"""

import json
import math
import os
import re

NIV_DIR = "public/data/translations/niv2011"
OUT_DIR = "public/data/chapter-guides"

# Book-level historical & literary metadata for all 66 books
BOOK_CONTEXT = {
    "GEN": ("Genesis", "Moses (traditionally)", "c. 1440–1400 BC", "Ancient Near East (Mesopotamia, Canaan, Egypt)", "Origins & Patriarchs", "Records the creation of the world, humanity's fall, the flood, and God's covenant promises to Abraham, Isaac, Jacob, and Joseph."),
    "EXO": ("Exodus", "Moses (traditionally)", "c. 1440–1400 BC", "Egypt and the Sinai Wilderness", "Redemption & Covenant Law", "Chronicles Israel's deliverance from Egyptian slavery, the Passover, the crossing of the Red Sea, the Ten Commandments, and the building of the Tabernacle."),
    "LEV": ("Leviticus", "Moses (traditionally)", "c. 1440–1400 BC", "Mount Sinai", "Holiness & Worship", "Provides instructions for Israel's priests and people on sacrifices, ritual purity, the Day of Atonement, and holy living before a holy God."),
    "NUM": ("Numbers", "Moses (traditionally)", "c. 1440–1400 BC", "Sinai to the Plains of Moab", "Wilderness Wanderings", "Follows Israel's 40-year journey through the wilderness, marked by censuses, rebellion, God's provision, and preparation to enter Canaan."),
    "DEU": ("Deuteronomy", "Moses (traditionally)", "c. 1406 BC", "Plains of Moab, east of the Jordan", "Covenant Renewal", "Presents Moses' farewell speeches to the new generation of Israelites, urging love and obedience to God before entering the Promised Land."),
    "JOS": ("Joshua", "Joshua (and later editors)", "c. 1400–1370 BC", "Land of Canaan", "Conquest & Inheritance", "Describes Israel's crossing of the Jordan River, the conquest of Canaanite cities, and the allotment of the land among the twelve tribes."),
    "JDG": ("Judges", "Unknown (traditionally Samuel)", "c. 1370–1050 BC", "Tribal territories of Israel", "Cycles of Rebellion & Rescue", "Depicts a turbulent era before Israel had a king, as the tribes repeatedly fell into idolatry, faced oppression, and were rescued by God-appointed judges."),
    "RUT": ("Ruth", "Unknown (traditionally Samuel)", "Period of the Judges (c. 1150 BC)", "Moab and Bethlehem", "Loyalty & Redemption", "Tells the story of Ruth's faithfulness to Naomi and her marriage to Boaz, a kinsman-redeemer, preserving the family line leading to King David."),
    "1SA": ("1 Samuel", "Samuel, Nathan, Gad", "c. 1100–1010 BC", "Israel (Shiloh, Gibeah, Judah)", "Transition to Monarchy", "Follows the prophet Samuel, the rise and tragic fall of Israel's first king Saul, and the anointing of young David."),
    "2SA": ("2 Samuel", "Nathan, Gad (traditionally)", "c. 1010–970 BC", "Hebron and Jerusalem", "Reign of King David", "Records David's reign as king over united Israel, God's eternal covenant with David's house, and the consequences of David's sin with Bathsheba."),
    "1KI": ("1 Kings", "Unknown (Jeremiah, trad.)", "c. 970–853 BC", "Jerusalem, Israel, and Judah", "Solomon & Divided Kingdom", "Covers Solomon's wisdom and temple construction, followed by the tragic split of Israel into northern and southern kingdoms and Elijah's ministry."),
    "2KI": ("2 Kings", "Unknown (Jeremiah, trad.)", "c. 853–586 BC", "Israel, Judah, Assyria, Babylon", "Decline & Exile", "Traces Elisha's miracles, the spiritual decline of both kingdoms, Assyria's conquest of Israel, and Babylon's destruction of Jerusalem."),
    "1CH": ("1 Chronicles", "Ezra (traditionally)", "Post-exilic (c. 450–400 BC)", "Written for returned exiles in Judah", "Spiritual Heritage & David", "Recounts genealogies from Adam to Israel and highlights David's faithful preparation for temple worship to encourage post-exilic returnees."),
    "2CH": ("2 Chronicles", "Ezra (traditionally)", "Post-exilic (c. 450–400 BC)", "Jerusalem and Judah", "Temple & Judah's Kings", "Focuses on Solomon's temple and the kings of Judah, emphasizing how faithfulness to God brings blessing while idolatry leads to exile."),
    "EZR": ("Ezra", "Ezra", "c. 538–457 BC", "Babylon to Jerusalem", "Return & Temple Rebuilding", "Documents the return of Jewish exiles under Zerubbabel and Ezra, the rebuilding of the Jerusalem temple, and spiritual renewal."),
    "NEH": ("Nehemiah", "Nehemiah", "c. 445–432 BC", "Susa and Jerusalem", "Rebuilding Walls & Community", "Follows Nehemiah's leadership in rebuilding Jerusalem's ruined walls in 52 days despite opposition, alongside covenant renewal."),
    "EST": ("Esther", "Unknown", "c. 483–473 BC (reign of Xerxes)", "Susa, Persian Empire", "Providence in Exile", "Shows how God's unseen providence worked through Queen Esther and Mordecai to rescue the Jewish people from genocide in Persia."),
    "JOB": ("Job", "Unknown", "Patriarchal era setting", "Land of Uz", "Suffering & Sovereignty", "Explores the mystery of innocent suffering through poetic dialogues between Job, his friends, and ultimately God speaking from the storm."),
    "PSA": ("Psalms", "David, Asaph, Sons of Korah, others", "c. 1400–450 BC", "Israel's worship & personal trials", "Worship, Lament & Praise", "Israel's inspired songbook expressing raw lament, thanksgiving, royal hope, wisdom, and joyful praise to God."),
    "PRO": ("Proverbs", "Solomon, Agur, Lemuel", "c. 970–700 BC", "Royal court & family instruction", "Practical Wisdom", "Offers pithy, memorable wisdom contrasting the path of the wise and righteous with the folly of the wicked."),
    "ECC": ("Ecclesiastes", "The Teacher (trad. Solomon)", "c. 935 BC", "Jerusalem", "Meaning Under the Sun", "Reflects honestly on the fleeting nature of earthly pursuits and concludes that true meaning is found in fearing God."),
    "SNG": ("Song of Solomon", "Solomon", "c. 970–930 BC", "Jerusalem & countryside", "Covenant Love", "Celebrates the beauty, longing, and faithfulness of marital love through rich poetic imagery."),
    "ISA": ("Isaiah", "Isaiah son of Amoz", "c. 740–680 BC", "Jerusalem during Assyrian crisis", "Judgment & Messianic Hope", "Calls Judah to repent of injustice and idolatry while foreseeing the coming Suffering Servant and renewed creation."),
    "JER": ("Jeremiah", "Jeremiah (with Baruch)", "c. 627–580 BC", "Judah before & during Babylonian fall", "Weeping Prophet & New Covenant", "Warns Judah of impending Babylonian judgment while promising a future New Covenant written on the heart."),
    "LAM": ("Lamentations", "Jeremiah (traditionally)", "c. 586 BC", "Ruins of Jerusalem", "Grief Over Jerusalem", "Five acrostic poems mourning the destruction of Jerusalem while clinging to God's unfailing mercies."),
    "EZK": ("Ezekiel", "Ezekiel", "c. 593–571 BC", "Babylonian exile by Kebar River", "God's Glory & Restoration", "Uses dramatic visions and symbolic acts to explain Jerusalem's fall and promise Israel's spiritual resurrection."),
    "DAN": ("Daniel", "Daniel", "c. 605–536 BC", "Babylonian and Persian courts", "Faithfulness in Exile", "Combines stories of courageous faith in foreign courts with apocalyptic visions of God's eternal kingdom."),
    "HOS": ("Hosea", "Hosea", "c. 755–715 BC", "Northern Kingdom of Israel", "Unfailing Covenant Love", "Uses Hosea's painful marriage to Gomer as a living parable of God's relentless love for unfaithful Israel."),
    "JOL": ("Joel", "Joel", "c. 835 or 500 BC", "Judah", "Day of the Lord", "Uses a devastating locust plague to call Judah to repentance and promises the outpouring of God's Spirit."),
    "AMO": ("Amos", "Amos", "c. 760–750 BC", "Northern Kingdom of Israel", "Justice & Righteousness", "A shepherd from Tekoa confronts Israel's wealthy elite for exploiting the poor while practicing empty religion."),
    "OBA": ("Obadiah", "Obadiah", "c. 586 BC", "Judah & Edom", "Judgment on Pride", "The shortest Old Testament book pronounces judgment on Edom for gloating over Jerusalem's fall."),
    "JON": ("Jonah", "Unknown (about Jonah)", "c. 780–750 BC", "Israel, Joppa, Nineveh", "God's Mercy to Nations", "Follows a reluctant prophet who flees God's call to preach to Assyria's capital, Nineveh, revealing God's compassion for all peoples."),
    "MIC": ("Micah", "Micah", "c. 740–700 BC", "Judah and Samaria", "Justice, Mercy & Humility", "Confronts corrupt leaders, calls God's people to act justly and love mercy, and foretells the Messiah's birth in Bethlehem."),
    "NAM": ("Nahum", "Nahum", "c. 663–612 BC", "Judah (addressing Nineveh)", "Fall of Nineveh", "Announces God's coming judgment on the brutal Assyrian capital of Nineveh, bringing comfort to oppressed Judah."),
    "HAB": ("Habakkuk", "Habakkuk", "c. 612–598 BC", "Judah", "Faith Amid Injustice", "Records the prophet's honest wrestling with why God allows evil, culminating in the call that 'the righteous will live by faith.'"),
    "ZEP": ("Zephaniah", "Zephaniah", "c. 640–620 BC", "Judah under King Josiah", "Purification & Joy", "Warns of the coming Day of the Lord while promising a purified remnant over whom God will rejoice with singing."),
    "HAG": ("Haggai", "Haggai", "520 BC", "Post-exilic Jerusalem", "Prioritizing God's House", "Urges returned exiles to resume rebuilding the neglected temple and promises God's presence and future glory."),
    "ZEC": ("Zechariah", "Zechariah", "520–480 BC", "Post-exilic Jerusalem", "Visions of Restoration", "Encourages temple builders with night visions and Messianic prophecies of a humble king entering Jerusalem on a donkey."),
    "MAL": ("Malachi", "Malachi", "c. 450–430 BC", "Post-exilic Judah", "Faithfulness & Expectation", "Addresses spiritual apathy among priests and people, closing the Old Testament with the promise of a coming messenger."),
    "MAT": ("Matthew", "Matthew (Levi)", "c. AD 50–70", "Jewish-Christian audience", "Jesus the Promised King", "Presents Jesus as the long-awaited Jewish Messiah, fulfilling Old Testament prophecy and teaching the Kingdom of Heaven."),
    "MRK": ("Mark", "John Mark", "c. AD 55–65", "Roman/Gentile audience", "Jesus the Suffering Servant", "Fast-paced Gospel highlighting Jesus' authority, miracles, and path to the cross as a ransom for many."),
    "LUK": ("Luke", "Luke (the physician)", "c. AD 60–65", "Gentile audience (Theophilus)", "Jesus Savior of All", "Carefully researched narrative emphasizing Jesus' compassion for the marginalized, prayer, and the work of the Holy Spirit."),
    "JHN": ("John", "John the Apostle", "c. AD 80–95", "Greco-Roman & Jewish readers", "Jesus the Son of God", "Presents seven miraculous signs and profound discourses so readers may believe Jesus is the Messiah and have eternal life."),
    "ACT": ("Acts", "Luke", "c. AD 62–64", "Jerusalem to Rome", "Birth & Spread of the Church", "Chronicles the Holy Spirit's empowerment of the apostles as the gospel spreads from Jerusalem across the Roman Empire."),
    "ROM": ("Romans", "Paul", "c. AD 57", "Written from Corinth to Rome", "Gospel & Righteousness", "Paul's clearest theological exposition of human sin, justification by faith, life in the Spirit, and God's plan for Israel and the nations."),
    "1CO": ("1 Corinthians", "Paul", "c. AD 55", "Written from Ephesus to Corinth", "Unity & Holiness in Church", "Addresses divisions, immorality, spiritual gifts, and the resurrection in a bustling, culturally complex Greek city."),
    "2CO": ("2 Corinthians", "Paul", "c. AD 55–56", "Written from Macedonia to Corinth", "Strength in Weakness", "Paul defends his apostolic ministry, celebrates reconciliation in Christ, and teaches that God's power is perfected in weakness."),
    "GAL": ("Galatians", "Paul", "c. AD 48–55", "Churches in Galatia", "Freedom in Grace", "Passionately defends justification by faith alone against teachers demanding Gentile believers observe Mosaic law."),
    "EPH": ("Ephesians", "Paul", "c. AD 60–62", "Written from Roman imprisonment", "Identity & Unity in Christ", "Celebrates believers' spiritual blessings in Christ, the unity of Jew and Gentile, and spiritual armor for daily life."),
    "PHP": ("Philippians", "Paul", "c. AD 60–62", "Written from prison to Philippi", "Joy in Christ", "A warm letter thanking the Philippian church for their partnership and urging humility, unity, and steadfast joy."),
    "COL": ("Colossians", "Paul", "c. AD 60–62", "Written from prison to Colossae", "Supremacy of Christ", "Exalts Christ as the supreme image of God and head of creation, countering deceptive philosophies."),
    "1TH": ("1 Thessalonians", "Paul", "c. AD 50–51", "Written from Corinth to Thessalonica", "Hope in Christ's Return", "Encourages a young persecuted church to stand firm in holiness and find comfort in the promise of Jesus' return."),
    "2TH": ("2 Thessalonians", "Paul", "c. AD 51–52", "Written from Corinth to Thessalonica", "Perseverance & Readiness", "Clarifies misconceptions about the Day of the Lord and urges believers not to grow weary in doing good."),
    "1TI": ("1 Timothy", "Paul", "c. AD 62–65", "To Timothy in Ephesus", "Healthy Church Leadership", "Instructs young pastor Timothy on guarding sound doctrine, public worship, and qualifications for church leaders."),
    "2TI": ("2 Timothy", "Paul", "c. AD 66–67", "Paul's final letter from Rome", "Passing the Torch", "Paul's heartfelt final charge to Timothy to endure hardship, preach the Word faithfully, and guard the gospel."),
    "TIT": ("Titus", "Paul", "c. AD 62–65", "To Titus on Crete", "Sound Doctrine & Good Deeds", "Guides Titus in organizing churches on Crete and living out grace through visible integrity and good works."),
    "PHM": ("Philemon", "Paul", "c. AD 60–62", "To Philemon in Colossae", "Reconciliation in Christ", "A personal plea asking Philemon to welcome back his runaway slave Onesimus not as a slave, but as a beloved brother."),
    "HEB": ("Hebrews", "Unknown", "c. AD 60–70", "Jewish Christians facing persecution", "Supremacy of Christ", "Demonstrates how Jesus is superior to angels, Moses, and the old priesthood, urging believers not to drift away."),
    "JAS": ("James", "James (brother of Jesus)", "c. AD 45–50", "Scattered Jewish believers", "Living Faith in Action", "Calls believers to practical wisdom, endurance in trials, control of the tongue, and faith demonstrated through love."),
    "1PE": ("1 Peter", "Peter", "c. AD 62–64", "Believers in Asia Minor", "Hope Under Suffering", "Encourages Christians facing social hostility to live with hope, holiness, and grace as citizens of heaven."),
    "2PE": ("2 Peter", "Peter", "c. AD 65–68", "Churches in Asia Minor", "Growing in Grace & Truth", "Warns against false teachers and reminds believers to grow in godliness while awaiting the new heavens and earth."),
    "1JN": ("1 John", "John the Apostle", "c. AD 85–95", "Churches around Ephesus", "Fellowship, Light & Love", "Assures believers of eternal life through testing truth, obedience, and sacrificial love for one another."),
    "2JN": ("2 John", "John the Apostle", "c. AD 85–95", "A local church ('chosen lady')", "Truth & Love", "A brief letter urging believers to walk in love while guarding against teachers who deny Jesus came in the flesh."),
    "3JN": ("3 John", "John the Apostle", "c. AD 85–95", "To Gaius", "Hospitality & Integrity", "Commends Gaius for supporting traveling missionaries and warns against the divisive ambition of Diotrephes."),
    "JUD": ("Jude", "Jude (brother of James)", "c. AD 65–80", "Early churches", "Contending for the Faith", "Urges believers to defend the apostolic faith against ungodly teachers while keeping themselves in God's love."),
    "REV": ("Revelation", "John the Apostle", "c. AD 95", "Seven churches in Asia Minor (Patmos)", "Victory of the Lamb", "Apocalyptic vision encouraging persecuted churches that Christ the Lamb reigns and will make all things new.")
}

CHAPTER_HIGHLIGHTS = {
    ("GEN", 1): "God speaks the universe into existence over six ordered days—forming light, sky, land, seas, plants, stars, and living creatures—and crowns His work by creating humanity in His own image. Seeing everything He has made, God declares creation very good.",
    ("GEN", 2): "Zooming in on the sixth day and seventh day of rest, this chapter describes God planting the Garden of Eden, forming Adam from the dust, and giving him work and care over the garden. Recognizing that it is not good for man to be alone, God fashions Eve from Adam's rib, establishing the foundation of marriage.",
    ("GEN", 3): "The serpent deceives Eve into doubting God's word, and both Adam and Eve eat from the forbidden tree of the knowledge of good and evil, bringing shame, brokenness, and separation from God. Yet even as God pronounces consequences and banishes them from Eden, He clothes them and promises an offspring who will crush the serpent's head.",
    ("GEN", 4): "Adam and Eve's sons Cain and Abel bring offerings to God, and when Abel's offering is favored, Cain gives in to jealousy and murders his brother. God confronts Cain, marks him for protection in exile, and later grants Adam and Eve another son, Seth, as people begin to call on the name of the Lord.",
    ("GEN", 6): "Human wickedness spreads across the earth until every inclination of the human heart is toward evil, grieving God's heart. Resolving to judge the earth with a flood, God shows favor to Noah—a righteous man who walks faithfully with Him—and instructs him to build an ark to preserve his family and every kind of living creature.",
    ("GEN", 12): "God calls Abram to leave his homeland and family for an unknown land, promising to make him a great nation and bless all peoples on earth through him. Abram obeys and journeys into Canaan, though a severe famine soon drives him to Egypt, where God protects Sarai and delivers them from Pharaoh.",
    ("EXO", 12): "On the eve of the tenth and final plague, God institutes the Passover meal, instructing Israelite households to place lamb's blood on their doorframes so judgment passes over them. After Pharaoh's resistance finally breaks at midnight, the Israelites hurry out of Egypt, beginning a new calendar and annual memorial of deliverance.",
    ("EXO", 14): "Trapped between Pharaoh's pursuing chariots and the Red Sea, the Israelites panic, but Moses urges them to stand firm and watch the Lord fight for them. God parts the sea so Israel walks through on dry ground, then closes the waters over the Egyptian army, sparking awe and trust in God.",
    ("EXO", 20): "Gathered at Mount Sinai amid thunder and smoke, Israel hears God speak the Ten Commandments—calling them to exclusive devotion, reverence, Sabbath rest, honor for parents, and integrity toward neighbors. Terrified by God's majesty, the people ask Moses to mediate between God and them.",
    ("PSA", 23): "David portrays the Lord as a faithful Shepherd who meets every need, leads beside quiet waters, and restores the soul. Even when walking through the darkest valley, David fears no evil because God is with him, promising goodness, mercy, and a lifelong home in the Lord's house.",
    ("PSA", 51): "Written after the prophet Nathan confronted David over his sin with Bathsheba, this psalm is a raw prayer of confession and repentance. David appeals to God's unfailing mercy, asks for a clean heart and a renewed, willing spirit, and recognizes that God desires a broken and contrite heart above mere sacrifices.",
    ("PSA", 119): "The longest chapter in Scripture is an intricate acrostic poem organized around the Hebrew alphabet, celebrating the beauty, wisdom, and sustaining power of God's Word. Across 176 verses, the psalmist prays for understanding, endurance in affliction, and delight in God's commands as a lamp for his feet.",
    ("ISA", 53): "The fourth Servant Song describes a despised and rejected figure who carries human griefs and is pierced for our transgressions. Though innocent and silent like a lamb led to slaughter, His willing sacrifice brings healing, justification, and peace with God.",
    ("MAT", 5): "Jesus opens the Sermon on the Mount with the Beatitudes, blessing the poor in spirit, the meek, and the peacemakers, and calling His followers the salt of the earth and light of the world. He then deepens the meaning of the law—addressing anger, lust, honesty, retaliation, and love for enemies—calling disciples to reflect the Father's perfection.",
    ("MAT", 28): "At dawn on the first day of the week, an angel rolls back the stone and announces to the women that Jesus has risen from the dead. The risen Lord meets His disciples in Galilee, declares that all authority in heaven and earth is His, and commissions them to make disciples of all nations.",
    ("LUK", 2): "A Roman census brings Joseph and Mary to Bethlehem, where Jesus is born and laid in a manger while angels announce the good news of great joy to nearby shepherds. Later, Simeon and Anna recognize the child in the temple, and at age twelve Jesus astounds Jerusalem's teachers with His understanding.",
    ("LUK", 15): "Responding to religious leaders who grumble that He welcomes sinners, Jesus tells three vivid parables: the Lost Sheep, the Lost Coin, and the Prodigal Son. Together they reveal heaven's rejoicing over one repentant sinner and the Father's eager, forgiving love for both wayward and self-righteous children.",
    ("JHN", 1): "John introduces Jesus as the eternal Word who was with God, is God, and became flesh to dwell among us full of grace and truth. John the Baptist points to Him as the Lamb of God, and the first disciples—including Andrew, Simon Peter, Philip, and Nathanael—begin following Jesus.",
    ("JHN", 3): "Pharisee Nicodemus visits Jesus at night and learns that no one can see God's kingdom without being born again by the Spirit. Jesus then explains God's love in sending His Son so that whoever believes in Him will not perish but have eternal life, followed by John the Baptist's humble testimony that Jesus must increase.",
    ("ACT", 2): "On the Day of Pentecost, the Holy Spirit fills the gathered believers with the sound of wind, tongues of fire, and the ability to speak in other languages. Peter preaches to the amazed crowd about Jesus' death and resurrection, leading three thousand people to repent, be baptized, and form a devoted, generous community.",
    ("ROM", 8): "Paul proclaims that there is now no condemnation for those in Christ Jesus, contrasting life ruled by the flesh with life led by the Spirit of adoption. Even amid present suffering, believers groan with creation in hope, assured that God works all things for good and nothing can ever separate us from His love in Christ.",
    ("1CO", 13): "Positioned in the middle of Paul's teaching on spiritual gifts, this chapter shows that love is the indispensable way of the Christian life. Without patient, kind, selfless love, even spectacular gifts like prophecy, tongues, and sacrifice gain nothing—and unlike temporary gifts, faith, hope, and love remain, with love the greatest.",
    ("EPH", 6): "Paul applies gospel unity to everyday relationships between children, parents, servants, and masters, urging mutual respect under Christ's lordship. He closes by calling believers to stand strong in the Lord's might, putting on the full armor of God—truth, righteousness, peace, faith, salvation, and the Word—with constant prayer.",
    ("PHP", 4): "Writing from prison, Paul urges unity, constant joy in the Lord, and prayerful thanksgiving instead of anxiety so God's peace will guard believers' hearts. Thanking the Philippians for their generous gift, he shares the secret of contentment in every circumstance through Christ who strengthens him.",
    ("HEB", 11): "Often called the 'Hall of Faith,' this chapter defines faith as confidence in what we hope for and assurance about what we do not see. It traces how Abel, Enoch, Noah, Abraham, Sarah, Moses, Rahab, and many others endured hardship and trusted God's promises while looking forward to a lasting heavenly city.",
    ("REV", 21): "After the final judgment, John sees a new heaven and a new earth where the old order of mourning, crying, and pain has passed away. The New Jerusalem descends like a radiant bride, and God Himself dwells directly with His people, making everything new.",
    ("REV", 22): "John describes the river of the water of life and the tree of life bearing fruit for the healing of the nations inside the New Jerusalem. The book closes with urgent invitations to come and drink freely, warnings not to alter the prophecy, and Jesus' repeated promise that He is coming soon."
}

STOP_WORDS = {
    "the", "and", "but", "for", "nor", "or", "yet", "so", "a", "an", "in", "on", "at",
    "to", "of", "by", "from", "with", "as", "into", "through", "about", "against",
    "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do",
    "does", "did", "will", "would", "shall", "should", "may", "might", "must", "can",
    "could", "he", "she", "it", "they", "we", "you", "i", "him", "her", "them", "us",
    "me", "his", "hers", "its", "their", "our", "your", "my", "this", "that", "these",
    "those", "who", "whom", "whose", "which", "what", "when", "where", "why", "how",
    "all", "each", "every", "both", "few", "more", "most", "other", "some", "such",
    "no", "not", "only", "own", "same", "than", "too", "very", "then", "now", "here",
    "there", "if", "because", "while", "after", "before", "until", "said", "says",
    "lord", "god", "one", "two", "three", "also", "even", "still", "away", "out", "up"
}


def clean_text(s):
    s = re.sub(r"\s+", " ", s).strip()
    # Balance stray opening/closing double quotes if a sentence was extracted mid-quote
    if s.count("“") > s.count("”"):
        s = s.replace("“", "")
    if s.count("”") > s.count("“"):
        s = s.replace("”", "")
    if s.count("‘") > s.count("'"):
        s = s.replace("‘", "")
    if s.count("'") > s.count("‘") and re.search(r"'\s*[.,!?]?$", s) and not re.search(r"[a-zA-Z]'[a-zA-Z]", s):
        s = re.sub(r"'(?=\s*[.,!?]?$)", "", s)
    if s.count('"') % 2 == 1:
        s = s.replace('"', "")
    return s.strip()


def split_sentences(texts):
    joined = " ".join(texts)
    # Split on sentence-ending punctuation followed by space and capital/quote
    raw = re.split(r"(?<=[.!?])\s+(?=[A-Z“\"‘'])", joined)
    sentences = []
    for s in raw:
        s = clean_text(s)
        words = s.split()
        if 7 <= len(words) <= 34:
            sentences.append(s)
    return sentences


def is_list_or_genealogy(texts):
    joined = " ".join(texts).lower()
    markers = [
        "was the father of", "the descendants of", "the sons of",
        "numbered", "cubits", "shekels", "young bull", "burnt offering",
        "grain offering", "fellowship offering", "boundary went"
    ]
    hits = sum(joined.count(m) for m in markers)
    return hits >= 5


def score_sentences(sentences):
    if not sentences:
        return []
    # Compute word TF-IDF-like weights within the chapter
    df = {}
    sent_tokens = []
    for s in sentences:
        toks = [w.lower() for w in re.findall(r"[a-zA-Z]{3,}", s) if w.lower() not in STOP_WORDS]
        sent_tokens.append(toks)
        for t in set(toks):
            df[t] = df.get(t, 0) + 1

    n = len(sentences)
    scores = []
    for idx, toks in enumerate(sent_tokens):
        if not toks:
            scores.append(0.0)
            continue
        val = sum((1.0 + math.log(n / (1 + df[t]))) for t in toks) / (len(toks) ** 0.65)
        # Slight penalty for generic dialogue intros
        low = sentences[idx].lower()
        if low.startswith(("the lord said to moses,", "then the lord said to", "he said to them,", "jesus said to")):
            val *= 0.72
        scores.append(val)
    return scores


def build_paragraph_summary(book_name, ch_num, verses_dict):
    verse_nums = sorted(int(k) for k in verses_dict.keys())
    texts = [verses_dict[str(v)].strip() for v in verse_nums if verses_dict.get(str(v))]
    v_count = len(texts)
    if v_count == 0:
        return f"{book_name} {ch_num} continues the book's message."

    # Handle genealogies / censuses / architectural & sacrificial lists cleanly
    if is_list_or_genealogy(texts):
        first = clean_text(texts[0])
        last = clean_text(texts[-1])
        if len(first) > 150:
            first = first[:147].rsplit(" ", 1)[0] + "..."
        if len(last) > 150:
            last = last[:147].rsplit(" ", 1)[0] + "..."
        return (
            f"In {book_name} {ch_num} ({v_count} verses), the text records detailed names, figures, or covenant instructions: "
            f"{first} Across the chapter, these records preserve Israel's order and heritage before God, concluding: {last}"
        )

    sentences = split_sentences(texts)
    if len(sentences) <= 3:
        combined = " ".join(clean_text(t) for t in texts)
        if len(combined) > 420:
            combined = combined[:417].rsplit(" ", 1)[0] + "..."
        return f"In {book_name} {ch_num}, {combined[0].lower() + combined[1:] if len(combined) > 1 else combined}" if not combined.startswith(("I ", "God ", "Lord ")) else combined

    scores = score_sentences(sentences)
    n = len(sentences)
    b1 = max(1, n // 3)
    b2 = max(b1 + 1, (2 * n) // 3)

    # Pick best sentence from Beginning, Middle, and End thirds
    i_beg = max(range(0, b1), key=lambda i: scores[i])
    i_mid = max(range(b1, b2), key=lambda i: scores[i])
    i_end = max(range(b2, n), key=lambda i: scores[i])

    chosen = [sentences[i_beg], sentences[i_mid], sentences[i_end]]
    paragraph = " ".join(chosen)
    if len(paragraph) > 650:
        # Trim neatly at sentence boundary if overly long
        paragraph = f"{chosen[0]} {chosen[2]}"
    return paragraph


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    total_chapters = 0

    for book_id, meta in BOOK_CONTEXT.items():
        book_name, author, era, setting, theme, overview = meta
        in_path = os.path.join(NIV_DIR, f"{book_id}.json")
        if not os.path.exists(in_path):
            raise FileNotFoundError(f"Missing {in_path}")

        with open(in_path, "r", encoding="utf-8") as f:
            book_data = json.load(f)

        out_path = os.path.join(OUT_DIR, f"{book_id}.json")
        existing_book = {}
        if os.path.exists(out_path):
            with open(out_path, "r", encoding="utf-8") as ef:
                existing_book = json.load(ef)

        chapters_out = {}
        for ch_key in sorted(book_data.keys(), key=lambda x: int(x)):
            ch_num = int(ch_key)
            verses_dict = book_data[ch_key]
            v_count = len(verses_dict)

            if (book_id, ch_num) in CHAPTER_HIGHLIGHTS:
                summary = CHAPTER_HIGHLIGHTS[(book_id, ch_num)]
            else:
                summary = build_paragraph_summary(book_name, ch_num, verses_dict)

            existing_hist = existing_book.get(str(ch_num), {}).get("historicalContext")
            if existing_hist:
                hist = existing_hist
            else:
                hist = (
                    f"Written around {era} and set in {setting}, {book_name} (attributed to {author}) "
                    f"focuses on {theme.lower()}. {overview} Reading with this backdrop in mind helps connect the chapter's "
                    f"events and teachings to what God's people were experiencing at the time."
                )

            chapters_out[str(ch_num)] = {
                "summary": summary,
                "historicalContext": hist,
                "verseCount": v_count
            }
            total_chapters += 1

        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(chapters_out, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Generated chapter guides for {len(BOOK_CONTEXT)} books ({total_chapters} chapters) in {OUT_DIR}/")


if __name__ == "__main__":
    main()
