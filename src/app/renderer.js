const treeEl = document.getElementById('tree');
const errorEl = document.getElementById('error');
const statusEl = document.getElementById('status');

const TYPE_ICONS = {
  'epic': ['fa-crown', '#ff7b00'],
  'feature': ['fa-trophy', '#773b93'],
  'user story': ['fa-book-open', '#0098c7'],
  'product backlog item': ['fa-book-open', '#0098c7'],
  'enabler': ['fa-gears', '#6b7280'],
  'task': ['fa-clipboard-check', '#f2cb1d'],
  'bug': ['fa-bug', '#cc293d'],
  'issue': ['fa-circle-exclamation', '#b4009e'],
  'test case': ['fa-flask', '#004b50']
};

const isDead = (n) => /abandon|removed|cut/i.test(n.status || '');

const STATE_COLORS = {
  'new': '#d0d0d0',
  'active': '#3fb950',
  'closed': '#3b82f6',
  'resolved': '#14b8a6',
  'abandoned': '#555555',
  'removed': '#555555'
};

function render(node, isRoot = false) {
  const li = document.createElement('li');
  const row = document.createElement('div');
  row.className = 'row';
  if (isDead(node)) li.classList.add('abandoned');

  const [icon, color] = TYPE_ICONS[(node.type || '').toLowerCase()] || ['fa-circle', '#888'];
  const type = document.createElement('span');
  type.className = 'type';
  type.title = node.type || '';
  const i = document.createElement('i');
  i.className = `fa-solid ${icon}`;
  i.style.color = color;
  type.appendChild(i);
  row.appendChild(type);

  const nameEl = document.createElement('span');
  nameEl.className = 'name';
  nameEl.textContent = `#${node.id} ${node.name}`;
  row.appendChild(nameEl);

  for (const pr of isRoot ? [] : node.prs || []) {
    const p = document.createElement('span');
    p.className = 'pr';
    p.title = `GitHub pull request #${pr.number}`;
    if (pr.url) {
      p.classList.add('link');
      p.title += ' (open)';
      p.addEventListener('click', () => window.api.open(pr.url));
    }
    const pi = document.createElement('i');
    pi.className = 'fa-solid fa-code-pull-request';
    p.append(pi, ` #${pr.number}`);
    row.appendChild(p);
  }

  const spacer = document.createElement('span');
  spacer.className = 'spacer';
  row.appendChild(spacer);

  if (node.assignee) {
    const a = document.createElement('span');
    a.className = 'assignee';
    a.textContent = node.assignee;
    row.appendChild(a);
  }

  if (node.url) {
    const open = document.createElement('span');
    open.className = 'open';
    open.title = 'Open in Azure DevOps';
    const oi = document.createElement('i');
    oi.className = 'fa-solid fa-arrow-up-right-from-square';
    open.appendChild(oi);
    open.addEventListener('click', () => window.api.open(node.url));
    row.appendChild(open);
  }

  const dot = document.createElement('span');
  dot.className = 'state';
  dot.title = node.status || '';
  dot.style.background = STATE_COLORS[(node.status || '').toLowerCase()] || '#888';
  row.appendChild(dot);
  li.appendChild(row);
  if (node.children.length) {
    const ul = document.createElement('ul');
    [...node.children]
      .sort((a, b) => isDead(a) - isDead(b) || a.id - b.id)
      .forEach((c) => ul.appendChild(render(c)));
    li.appendChild(ul);
  }
  return li;
}

const idEl = document.getElementById('id');
const loaderEl = document.getElementById('loader');

function start() {
  errorEl.textContent = '';
  statusEl.textContent = '';
  treeEl.replaceChildren();
  loaderEl.hidden = false;
  window.api.start(idEl.value.trim(), '');
}

document.getElementById('form').addEventListener('submit', (e) => {
  e.preventDefault();
  start();
});

window.api.getSettings().then((s) => {
  if (s.id) {
    idEl.value = s.id;
    start();
  }
});

window.api.onTree(({ tree, updated }) => {
  loaderEl.hidden = true;
  errorEl.textContent = '';
  if (tree) treeEl.replaceChildren(render(tree, true));
  statusEl.textContent = `Updated ${new Date(updated).toLocaleTimeString('en-GB', { hour12: false })}`;
});

window.api.onError((msg) => {
  loaderEl.hidden = true;
  errorEl.textContent = msg;
});
