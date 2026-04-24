// api/bfhl.js
export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { data } = req.body;
  if (!Array.isArray(data)) {
    return res.status(400).json({ error: 'Invalid data' });
  }

  // Replace with your details
  const user_id = "priyanka_15052005";
  const email_id = "priyanka_jakkampudi@srmap.edu.in";
  const college_roll_number = "AP23110011309";

  const invalid_entries = [];
  const duplicate_edges = [];
  const edges = [];
  const seen = new Set();

  // Process each entry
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
      duplicate_edges.push(edge);
    } else {
      seen.add(edge);
      edges.push({ parent, child });
    }
  });

  // Build graph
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

  // Roots are nodes with inDegree 0
  const roots = Array.from(allNodes).filter(node => !inDegree[node]);

  // For cycles, find components
  const visited = new Set();
  const hierarchies = [];
  let total_trees = 0;
  let total_cycles = 0;
  let largest_tree_root = null;
  let max_depth = 0;

  function dfs(node, path = new Set()) {
    if (path.has(node)) return true; // cycle
    if (visited.has(node)) return false;
    visited.add(node);
    path.add(node);
    if (graph[node]) {
      for (const child of graph[node]) {
        if (dfs(child, path)) return true;
      }
    }
    path.delete(node);
    return false;
  }

  function buildTree(node, visitedInTree = new Set()) {
    if (visitedInTree.has(node)) return {}; // cycle, but shouldn't happen
    visitedInTree.add(node);
    const children = {};
    if (graph[node]) {
      for (const child of graph[node]) {
        children[child] = buildTree(child, visitedInTree);
      }
    }
    return { [node]: children };
  }

  function getDepth(tree) {
    if (!tree || Object.keys(tree).length === 0) return 0;
    const node = Object.keys(tree)[0];
    const children = tree[node];
    if (Object.keys(children).length === 0) return 1;
    return 1 + Math.max(...Object.values(children).map(getDepth));
  }

  // Process each root
  roots.forEach(root => {
    const hasCycle = dfs(root);
    if (hasCycle) {
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true
      });
      total_cycles++;
    } else {
      const tree = buildTree(root);
      const depth = getDepth(tree);
      hierarchies.push({
        root,
        tree,
        depth
      });
      total_trees++;
      if (depth > max_depth || (depth === max_depth && (!largest_tree_root || root < largest_tree_root))) {
        max_depth = depth;
        largest_tree_root = root;
      }
    }
  });

  // Handle isolated cycles or cycles without roots
  Array.from(allNodes).forEach(node => {
    if (!visited.has(node)) {
      // This is a cycle component
      const component = [];
      function collect(node) {
        if (visited.has(node)) return;
        visited.add(node);
        component.push(node);
        if (graph[node]) graph[node].forEach(child => collect(child));
        // Reverse edges for incoming
        for (const [p, children] of Object.entries(graph)) {
          if (children.includes(node)) {
            collect(p);
          }
        }
      }
      collect(node);
      // Use smallest as root
      const root = component.sort()[0];
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true
      });
      total_cycles++;
    }
  });

  const summary = {
    total_trees,
    total_cycles,
    largest_tree_root: largest_tree_root || ""
  };

  res.status(200).json({
    user_id,
    email_id,
    college_roll_number,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary
  });
}