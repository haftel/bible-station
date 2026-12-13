#!/usr/bin/env python3
"""
Generates per-book chapter guides (summary + historicalContext + verseCount)
for all 66 books (1,189 chapters) into public/data/chapter-guides/<BOOK_ID>.json.
"""

import json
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

# Specific chapter highlights for well-known chapters to make summaries extra vivid
CHAPTER_HIGHLIGHTS = {
    ("GEN", 1): "God speaks the universe into existence over six days, culminating in the creation of humanity in His image, and declares His creation very good.",
    ("GEN", 2): "Focuses on the seventh day of rest, the Garden of Eden, the creation of Adam and Eve, and the institution of marriage.",
    ("GEN", 3): "The serpent deceives Eve, humanity falls into sin and separation from God, and God promises a future offspring who will crush the serpent.",
    ("GEN", 12): "God calls Abram to leave his homeland and promises to make him a great nation through whom all peoples on earth will be blessed.",
    ("EXO", 12): "God institutes the Passover meal on the night of the tenth plague, sparing Israel's firstborn and leading to their release from Egypt.",
    ("EXO", 14): "Trapped between Pharaoh's army and the Red Sea, Israel watches God part the waters so they walk across on dry ground.",
    ("EXO", 20): "God speaks the Ten Commandments to Israel at Mount Sinai, establishing the moral foundation of the covenant.",
    ("PSA", 23): "David celebrates the Lord as his attentive Shepherd who provides, guides through dark valleys, and welcomes him home forever.",
    ("PSA", 51): "David's heartfelt prayer of repentance after his sin with Bathsheba, pleading for a clean heart and a steadfast spirit.",
    ("PSA", 119): "The longest chapter in the Bible—an acrostic poem celebrating the beauty, wisdom, and life-giving power of God's Word.",
    ("ISA", 53): "The fourth Servant Song prophesies a Suffering Servant who bears the sins and sorrows of many to bring healing and peace.",
    ("MAT", 5): "Jesus begins the Sermon on the Mount with the Beatitudes, calling His followers to be salt and light and revealing the heart of God's law.",
    ("MAT", 28): "Women discover the empty tomb, the risen Jesus appears to His disciples, and He gives the Great Commission to make disciples of all nations.",
    ("LUK", 2): "Jesus is born in Bethlehem, angels announce good news to shepherds, and young Jesus later amazes teachers in the Jerusalem temple.",
    ("LUK", 15): "Jesus tells three parables—the Lost Sheep, the Lost Coin, and the Prodigal Son—revealing God's joy over every sinner who repents.",
    ("JHN", 1): "Introduces Jesus as the eternal Word made flesh, John the Baptist's testimony, and the calling of the first disciples.",
    ("JHN", 3): "Nicodemus visits Jesus at night and hears the famous declaration of new birth and God's love in sending His Son.",
    ("ACT", 2): "On the Day of Pentecost, the Holy Spirit descends on the believers, Peter preaches, and three thousand people are baptized.",
    ("ROM", 8): "Celebrates life in the Spirit, adoption as God's children, and the unshakable promise that nothing can separate us from God's love.",
    ("1CO", 13): "Paul's classic hymn to love, showing that without selfless love, even the greatest spiritual gifts amount to nothing.",
    ("EPH", 6): "Instructs Christian households on mutual respect and calls believers to put on the full armor of God to stand firm.",
    ("PHP", 4): "Urges believers to rejoice always, replace anxiety with prayer, and find contentment through Christ who strengthens them.",
    ("HEB", 11): "The 'Hall of Faith' recounts how Old Testament men and women trusted God's promises even when they could not yet see them fulfilled.",
    ("REV", 21): "John sees a new heaven and a new earth, where God dwells with His people and wipes away every tear from their eyes.",
    ("REV", 22): "Pictures the river and tree of life in the New Jerusalem and closes Scripture with Jesus' promise that He is coming soon."
}


def clean_sentence(s):
    s = re.sub(r"\s+", " ", s).strip()
    return s


def summarize_from_verses(book_name, ch_num, verses_dict):
    verse_nums = sorted(int(k) for k in verses_dict.keys())
    texts = [verses_dict[str(v)] for v in verse_nums if verses_dict.get(str(v))]
    v_count = len(texts)
    if v_count == 0:
        return f"{book_name} chapter {ch_num} continues the book's message."

    joined = " ".join(texts)
    # Extract a couple of key opening/closing cues cleanly
    first_v = clean_sentence(texts[0])
    if len(first_v) > 135:
        first_v = first_v[:132].rsplit(" ", 1)[0] + "..."

    # Find prominent capitalized names/nouns (excluding common sentence starters)
    stop = {"The", "And", "But", "For", "Now", "Then", "When", "In", "On", "At", "To", "Of", "He", "She", "They", "You", "I", "We", "It", "This", "That", "If", "So", "As", "By", "From", "With", "Who", "What", "Why", "How", "All", "My", "Your", "His", "Her", "Their", "Our", "Let", "Do", "Be", "Have", "Not", "No", "Yes", "O", "A", "An", "Or", "Nor", "Yet", "There", "Here", "After", "Before", "While", "Because", "Though", "Lord", "God"}
    words = re.findall(r"\b[A-Z][a-z]{2,}\b", joined)
    freq = {}
    for w in words:
        if w not in stop:
            freq[w] = freq.get(w, 0) + 1
    top_names = [k for k, _ in sorted(freq.items(), key=lambda x: -x[1])[:3]]

    names_phrase = ""
    if top_names:
        if len(top_names) == 1:
            names_phrase = f" Key focus includes {top_names[0]}."
        elif len(top_names) == 2:
            names_phrase = f" Key figures/themes include {top_names[0]} and {top_names[1]}."
        else:
            names_phrase = f" Key figures/themes include {top_names[0]}, {top_names[1]}, and {top_names[2]}."

    return f"In {book_name} {ch_num} ({v_count} verses), the chapter opens: \"{first_v}\"{names_phrase}"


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

        chapters_out = {}
        for ch_key in sorted(book_data.keys(), key=lambda x: int(x)):
            ch_num = int(ch_key)
            verses_dict = book_data[ch_key]
            v_count = len(verses_dict)

            if (book_id, ch_num) in CHAPTER_HIGHLIGHTS:
                summary = CHAPTER_HIGHLIGHTS[(book_id, ch_num)]
            else:
                summary = summarize_from_verses(book_name, ch_num, verses_dict)

            hist = (
                f"{book_name} ({era}, set in {setting}; author: {author}) "
                f"centers on {theme.lower()}. {overview}"
            )

            chapters_out[str(ch_num)] = {
                "summary": summary,
                "historicalContext": hist,
                "verseCount": v_count
            }
            total_chapters += 1

        out_path = os.path.join(OUT_DIR, f"{book_id}.json")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(chapters_out, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Generated chapter guides for {len(BOOK_CONTEXT)} books ({total_chapters} chapters) in {OUT_DIR}/")


if __name__ == "__main__":
    main()
