const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/frontend.html');
});

// Helper functions
function validateInput(data) {
  const invalid_entries = [];
  const duplicate_edges = [];
  const edges = [];
  const seen = new Set();

  data.forEach(entry => {
    const trimmed = entry.trim();
    if (!trimmed) {
      invalid_entries.push(entry);
      return;
    }
    const match = trimmed.match(/^([A-Z])->([A-Z])$/);
    if (!match) {
      invalid_entries.push(entry);
      return;
    }
    const [_, parent, child] = match;
    if (parent === child) {
      invalid_entries.push(entry);
      return;
    }
    const edge = `${parent}->${child}`;
    if (seen.has(edge)) {
      if (!duplicate_edges.includes(edge)) {
        duplicate_edges.push(edge);
      }
    } else {
      seen.add(edge);
      edges.push({ parent, child });
    }
  });

  return { edges, invalid_entries, duplicate_edges };
}

function buildGraph(edges) {
  const graph = {};
  const inDegree = {};
  const allNodes = new Set();

  edges.forEach(({ parent, child }) => {
    if (!graph[parent]) graph[parent] = [];
    graph[parent].push(child);
    allNodes.add(parent);
    allNodes.add(child);
    inDegree[child] = (inDegree[child] || 0) + 1;
    if (!inDegree[parent]) inDegree[parent] = 0;
  });

  return { graph, inDegree, allNodes };
}

function detectCycleDFS(node, graph, visited, path) {
  if (path.has(node)) return true;
  if (visited.has(node)) return false;
  visited.add(node);
  path.add(node);
  if (graph[node]) {
    for (const child of graph[node]) {
      if (detectCycleDFS(child, graph, visited, path)) return true;
    }
  }
  path.delete(node);
  return false;
}

function buildTree(node, graph, visited) {
  if (visited.has(node)) return {};
  visited.add(node);
  const children = {};
  if (graph[node]) {
    for (const child of graph[node]) {
      children[child] = buildTree(child, graph, visited);
    }
  }
  return children;
}

function calculateDepth(tree) {
  if (!tree || Object.keys(tree).length === 0) return 0;
  const node = Object.keys(tree)[0];
  const children = tree[node];
  if (Object.keys(children).length === 0) return 1;
  const childDepths = Object.entries(children).map(([childName, childSubtree]) => {
    return calculateDepth({ [childName]: childSubtree });
  });
  return 1 + Math.max(...childDepths);
}

app.post('/bfhl', (req, res) => {
  const { data } = req.body;
  if (!Array.isArray(data)) {
    return res.status(400).json({ error: 'Invalid data' });
  }

  // Replace with your details
  const user_id = "priyanka_15052005";
  const email_id = "priyanka_jakkampudi@srmap.edu.in";
  const college_roll_number = "AP23110011309";

  const { edges, invalid_entries, duplicate_edges } = validateInput(data);
  const { graph, inDegree, allNodes } = buildGraph(edges);

  const roots = Array.from(allNodes).filter(node => !inDegree[node]);

  const visited = new Set();
  const hierarchies = [];
  let total_trees = 0;
  let total_cycles = 0;
  let largest_tree_root = null;
  let max_depth = 0;

  // Process roots
  roots.forEach(root => {
    const path = new Set();
    const hasCycle = detectCycleDFS(root, graph, visited, path);
    if (hasCycle) {
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true
      });
      total_cycles++;
    } else {
      const treeVisited = new Set();
      const children = buildTree(root, graph, treeVisited);
      const tree = { [root]: children };
      const depth = calculateDepth(tree);
      const hierarchy = {
        root,
        tree,
        depth
      };
      hierarchies.push(hierarchy);
      total_trees++;
      if (depth > max_depth || (depth === max_depth && (!largest_tree_root || root < largest_tree_root))) {
        max_depth = depth;
        largest_tree_root = root;
      }
    }
  });

  // Handle cycles without roots
  Array.from(allNodes).forEach(node => {
    if (!visited.has(node)) {
      const component = new Set();
      function collect(n) {
        if (visited.has(n) || component.has(n)) return;
        component.add(n);
        if (graph[n]) graph[n].forEach(collect);
        // Reverse
        for (const [p, children] of Object.entries(graph)) {
          if (children.includes(n)) collect(p);
        }
      }
      collect(node);
      const root = Array.from(component).sort()[0];
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true
      });
      total_cycles++;
      component.forEach(n => visited.add(n));
    }
  });

  const summary = {
    total_trees,
    total_cycles,
    largest_tree_root: largest_tree_root || ""
  };

  res.json({
    user_id,
    email_id,
    college_roll_number,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});