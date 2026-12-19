const nodesBySnapshot = new WeakMap();
const edgesBySnapshot = new WeakMap();
export function canvasNodeIndex(nodes) {
    let index = nodesBySnapshot.get(nodes);
    if (!index) {
        index = new Map(nodes.map((node, order)=>[
                node.id,
                {
                    node,
                    order
                }
            ]));
        nodesBySnapshot.set(nodes, index);
    }
    return index;
}
function addNeighbor(index, id, neighbor) {
    const list = index.get(id);
    if (list) list.push(neighbor);
    else index.set(id, [
        neighbor
    ]);
}
export function canvasNeighbors(graph, nodeId, direction, order) {
    let adjacency = edgesBySnapshot.get(graph.connections);
    if (!adjacency) {
        adjacency = {
            upstream: new Map(),
            downstream: new Map()
        };
        for (const edge of graph.connections){
            addNeighbor(adjacency.upstream, edge.toNodeId, edge.fromNodeId);
            addNeighbor(adjacency.downstream, edge.fromNodeId, edge.toNodeId);
        }
        edgesBySnapshot.set(graph.connections, adjacency);
    }
    const neighbors = adjacency[direction].get(nodeId);
    if (!neighbors) return [];
    const index = canvasNodeIndex(graph.nodes);
    const entries = [];
    for (const id of order === "node" ? new Set(neighbors) : neighbors){
        const entry = index.get(id);
        if (entry) entries.push(entry);
    }
    if (order === "node") entries.sort((a, b)=>a.order - b.order);
    return entries.map((entry)=>entry.node);
}
