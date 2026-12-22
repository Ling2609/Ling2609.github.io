/* Job-fit checker: a small, honest cousin of SkillMap. It looks for known skill words in
   a pasted job ad and shows where each one was used. It all runs in the browser: nothing
   is sent or saved. To add a skill, add a line to HAVE; to recognise more words, see OTHER. */
(() => {
  const box = document.querySelector('[data-match]');
  if (!box) return;

  const P = {
    ntt: ['NTT DATA internship', '#experience'], skillmap: ['SkillMap', 'projects.html#skillmap'],
    lumina: ['Lumina', 'projects.html#lumina'], makan: ['Makan Apa?', 'projects.html#makan-apa'],
    ratings: ['Customer Analytics', 'projects.html#customer-analytics'], hotel: ['APU Hotel Management', 'projects.html#more-projects'],
    focus: ['Productivity App', 'projects.html#more-projects'], hospital: ['Hospital Patient Care', 'projects.html#more-projects'],
    aws: ['AWS badges and courses', 'achievements.html'], pmi: ['PMI Agile badge', 'achievements.html'], apu: ['Languages I speak', '#experience'],
  };
  // name, words to look for, where it was used
  const HAVE = [
    ['Java', /\bjava\b(?!\s*(?:script|ee\b))/gi, 'hotel'],
    ['Python', /\bpython\b/gi, 'skillmap lumina'],
    ['C#', /\bc#/gi, 'ntt'],
    ['C++', /\bc\+\+/gi, 'hospital'],
    ['JavaScript', /\bjavascript\b|\bES6\b/gi, 'skillmap lumina makan'],
    ['R', /(?<![\w&.+#/-])R(?![\w&.+#'’-])/g, 'ratings'],
    ['Jakarta EE', /\bjakarta(?: ee)?\b|\bjava ee\b|\bj2ee\b/gi, 'hotel'],
    ['FastAPI', /\bfast ?api\b/gi, 'skillmap'],
    ['Flask', /\bflask\b/gi, 'lumina'],
    ['REST APIs', /\brest(?:ful)?[ -]?(?:apis?|services?|web services?)\b|\bRESTful\b/gi, 'skillmap'],
    ['React', /\bReact(?:\.?js)?\b(?! ?native)|\breact\.?js\b/g, 'skillmap lumina'],
    ['Tailwind CSS', /\btailwind(?: ?css)?\b/gi, 'skillmap'],
    ['HTML', /\bhtml5?\b/gi, 'makan'],
    ['CSS', /(?<!tailwind )\bcss3?\b/gi, 'makan'],
    ['Flutter', /\bflutter\b|\bdart\b/gi, 'focus'],
    ['Android Studio', /\bandroid(?: studio)?\b/gi, 'focus'],
    ['SQL', /(?<!ms |my|no|microsoft )\bsql\b(?! ?server)/gi, 'ntt hotel'],
    ['SQL Server', /\b(?:ms ?|microsoft )?sql ?server\b|\bms ?sql\b|\bt-sql\b/gi, 'ntt'],
    ['Stored procedures', /\bstored proc(?:edure)?s?\b/gi, 'ntt'],
    ['PostgreSQL', /\bpostgres(?:ql)?\b/gi, 'ntt skillmap hotel'],
    ['MongoDB', /\bmongo ?db\b/gi, 'skillmap'],
    ['NoSQL', /\bno-?sql\b/gi, 'skillmap focus'],
    ['Firebase', /\bfirebase\b|\bfirestore\b/gi, 'focus'],
    ['AWS', /\baws\b|\bamazon web services\b/gi, 'aws'],
    ['Git', /\bgit\b/gi, 'skillmap lumina'],
    ['GitHub', /\bgithub\b(?! actions)/gi, 'skillmap lumina'],
    ['JMeter', /\bjmeter\b|\b(?:load|performance)[ -]test(?:ing|s)?\b/gi, 'ntt'],
    ['Automated tests', /\bunit[ -]test(?:ing|s)?\b|\bautomated test(?:ing|s)?\b|\btest automation\b|\bplaywright\b|\bpytest\b|\bvitest\b/gi, 'skillmap'],
    ['Machine learning', /\bmachine learning\b|\bxgboost\b|\brandom forests?\b/gi, 'ratings skillmap'],
    ['Computer vision', /\bcomputer vision\b|\byolo\b/gi, 'lumina'],
    ['IoT', /\biot\b|\binternet of things\b|\bmqtt\b|\besp32\b|\barduino\b/gi, 'lumina'],
    ['Data structures', /\bdata structures?\b/gi, 'hospital'],
    ['Payments (ISO 8583)', /\biso ?8583\b|\bpayment (?:systems?|processing|gateways?|messages?)\b/gi, 'ntt'],
    ['Agile', /\bagile\b/gi, 'pmi'],
    ['English', /\benglish\b/gi, 'apu'],
    ['Chinese', /\bmandarin\b|\bchinese\b/gi, 'apu'],
    ['Malay', /\bbahasa(?: (?:malaysia|melayu))?\b|\bmalay\b/gi, 'apu'],
  ];
  // Common asks that this site does not show.
  const OTHER = Object.entries({
    TypeScript: 'typescript', Angular: 'angular(?:js)?', Vue: 'vue(?:\\.?js)?', 'Next.js': 'next\\.?js', 'Node.js': 'node(?:\\.?js)', 'React Native': 'react native',
    'Spring Boot': 'spring(?: ?boot| framework| mvc)', '.NET': '(?:asp)?\\.net(?: core)?', Django: 'django', PHP: 'php', Laravel: 'laravel', Go: 'golang', Rust: 'rust', Kotlin: 'kotlin', Swift: 'swift(?:ui)?', Ruby: 'ruby(?: on rails)?', Scala: 'scala',
    Docker: 'docker', Kubernetes: 'kubernetes|k8s', Azure: 'azure', 'Google Cloud': 'google cloud|gcp', Terraform: 'terraform', Jenkins: 'jenkins', 'GitHub Actions': 'github actions', 'CI/CD': 'ci ?/ ?cd', Linux: 'linux|unix',
    MySQL: 'mysql', Oracle: 'oracle', Redis: 'redis', Kafka: 'kafka', RabbitMQ: 'rabbitmq', Elasticsearch: 'elasticsearch', GraphQL: 'graphql', Microservices: 'micro-?services?',
    Selenium: 'selenium', Cypress: 'cypress', Jira: 'jira', Scrum: 'scrum', Figma: 'figma', 'Power BI': 'power ?bi', Tableau: 'tableau', Excel: 'microsoft excel|ms excel', TensorFlow: 'tensorflow', PyTorch: 'pytorch', Spark: 'apache spark|pyspark', SAP: 'sap', Salesforce: 'salesforce', WordPress: 'wordpress',
  }).map(([name, re]) => [name, new RegExp(`(?<![\\w])(?:${re})(?![\\w])`, 'gi')]);

  const $ = (s) => box.querySelector(s);
  const input = $('textarea'), mirror = $('[data-mirror]'), said = $('[data-said]'), bar = $('[data-cells]');
  const haveList = $('[data-have]'), gap = $('[data-gap]'), gapList = $('[data-gap] ul'), clear = $('[data-clear]');
  const example = input.value;

  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  function check() {
    const text = input.value;
    const hits = [];
    const find = (list, kind) => list.filter(([, re]) => {
      const m = [...text.matchAll(re)];
      m.forEach((x) => hits.push([x.index, x.index + x[0].length, kind]));
      return m.length;
    });
    const have = find(HAVE, 'yes'), miss = find(OTHER, 'no'), all = have.length + miss.length;

    // Paint the words behind the text box.
    mirror.textContent = '';
    let at = 0;
    hits.sort((a, b) => a[0] - b[0]).forEach(([from, to, kind]) => {
      if (from < at) return;
      mirror.append(text.slice(at, from), make('mark', kind, text.slice(from, to)));
      at = to;
    });
    mirror.append(`${text.slice(at)}\n`);
    mirror.scrollTop = input.scrollTop;

    said.textContent = !text.trim() ? 'Paste a job ad to see the match.'
      : !all ? 'No skill words found. Try pasting the requirements part of the ad.'
        : all === 1 ? (have.length ? 'I have used the one skill found' : 'One skill found, not shown on this site')
          : `I have used ${have.length} of the ${all} skills found`;
    bar.replaceChildren(...have.map(() => make('i', 'yes')), ...miss.map(() => make('i')));
    haveList.replaceChildren(...have.map(([name, , used], i) => {
      const li = make('li');
      li.style.setProperty('--i', i);
      const where = make('span');
      used.split(' ').forEach((k) => { const a = make('a', '', P[k][0]); a.href = P[k][1]; where.append(a); });
      li.append(make('strong', '', name), where);
      return li;
    }));
    gap.hidden = !miss.length;
    gapList.replaceChildren(...miss.map(([name]) => make('li', '', name)));
    clear.textContent = text ? 'Clear and paste yours' : 'Show the example';
  }

  let wait;
  input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(check, 200); });
  input.addEventListener('scroll', () => { mirror.scrollTop = input.scrollTop; });
  clear.addEventListener('click', () => { input.value = input.value ? '' : example; check(); input.focus(); });
  box.classList.add('is-ready');
  check();
})();
