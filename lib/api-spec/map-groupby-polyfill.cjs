// Orval calls Map.groupBy, which is not available in the workspace's Node 20 runtime.
if (typeof Map.groupBy !== "function") {
  Map.groupBy = function groupBy(items, callback) {
    const groups = new Map();
    let index = 0;

    for (const item of items) {
      const key = callback(item, index++);
      const group = groups.get(key);
      if (group) {
        group.push(item);
      } else {
        groups.set(key, [item]);
      }
    }

    return groups;
  };
}
