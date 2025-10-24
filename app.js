/* app.js - PWA-ready app logic
   - Place Primary_IngredientList_CLEAN.json in same folder
   - Groups order: The Main Event, Meat Free Magic, Rainbow Alley, Dessert Trolley
   - Displays per-dish tables with columns: Ingredient, Supplier, Code, Measure, Total
*/

let ingredientData = [];
const GROUP_ORDER = [
  "The Main Event",
  "Meat Free Magic",
  "Rainbow Alley",
  "Dessert Trolley"
];

async function loadData() {
  try {
    const resp = await fetch("Primary_IngredientList_CLEAN.json");
    ingredientData = await resp.json();
  } catch (err) {
    console.error("Could not load Primary_IngredientList_CLEAN.json", err);
    alert("Unable to load Primary_IngredientList_CLEAN.json. Make sure it's in the same folder.");
    return;
  }

  // Normalise and convert
  ingredientData = ingredientData.map(r => ({
    ...r,
    menu: String(r.menu || "N/A").trim(),
    week: String(r.week || "N/A").trim(),
    day: String(r.day || "N/A").trim(),
    Dish: String(r.Dish || "").trim(),
    "Type of dish": String(r["Type of dish"] || r["Type of dish "] || "Others").trim(),
    Ingredient: String(r.Ingredient || "").trim(),
    Supplier: String(r.Supplier || "").trim(),
    "Code/where to order": String(r["Code/where to order"] || "").trim(),
    "Volume Measure": String(r["Volume Measure"] || "").trim(),
    "10 Portions": Number(r["10 Portions"] || 0)
  }));

  populateMenus();
}

function uniqueValuesFor(field, filter = {}) {
  return [...new Set(
    ingredientData
      .filter(r => {
        return Object.entries(filter).every(([k,v]) => {
          if (!v) return true;
          return String((r[k]||"")).toLowerCase() === String(v).toLowerCase();
        });
      })
      .map(r => r[field] || "N/A")
  )].filter(x => x !== undefined && x !== null);
}

function populateMenus() {
  const menuSelect = document.getElementById("menuSelect");
  const menus = uniqueValuesFor("menu");
  menuSelect.innerHTML = `<option value="">-- Select menu --</option>`;
  menus.sort().forEach(m => {
    const opt = document.createElement("option"); opt.value = m; opt.textContent = m;
    menuSelect.appendChild(opt);
  });
}

function populateWeeks() {
  const menu = document.getElementById("menuSelect").value;
  const weekSelect = document.getElementById("weekSelect");
  weekSelect.innerHTML = `<option value="">-- Select week --</option>`;
  const weeks = uniqueValuesFor("week", { menu });
  weeks.sort().forEach(w => {
    const opt = document.createElement("option"); opt.value = w; opt.textContent = w;
    weekSelect.appendChild(opt);
  });
  document.getElementById("daySelect").innerHTML = `<option value="">Select week first</option>`;
}

function populateDays() {
  const menu = document.getElementById("menuSelect").value;
  const week = document.getElementById("weekSelect").value;
  const daySelect = document.getElementById("daySelect");
  daySelect.innerHTML = `<option value="">-- Select day --</option>`;
  const days = uniqueValuesFor("day", { menu, week });
  const weekdayOrder = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  days.sort((a,b) => {
    const ai = weekdayOrder.indexOf(a);
    const bi = weekdayOrder.indexOf(b);
    if (ai === -1 || bi === -1) return String(a).localeCompare(String(b));
    return ai - bi;
  }).forEach(d => {
    const opt = document.createElement("option"); opt.value = d; opt.textContent = d;
    daySelect.appendChild(opt);
  });
}

function showDishesForSelection() {
  const menu = document.getElementById("menuSelect").value;
  const week = document.getElementById("weekSelect").value;
  const day = document.getElementById("daySelect").value;

  if (!menu || !week || !day) {
    alert("Please select Menu, Week and Day.");
    return;
  }

  const container = document.getElementById("dishesContainer");
  container.innerHTML = "";

  const relevant = ingredientData.filter(r =>
    String(r.menu).toLowerCase() === menu.toLowerCase()
    && String(r.week).toLowerCase() === week.toLowerCase()
    && String(r.day).toLowerCase() === day.toLowerCase()
  );

  const dishNames = [...new Set(relevant.map(r => r.Dish))].sort();

  const dishMap = {};
  dishNames.forEach(d => {
    dishMap[d] = relevant.filter(r => r.Dish === d);
  });

  const typeMap = {};
  Object.entries(dishMap).forEach(([dish, items]) => {
    const t = items[0]["Type of dish"] || "Others";
    if (!typeMap[t]) typeMap[t] = {};
    typeMap[t][dish] = items;
  });

  const typesOrdered = [...GROUP_ORDER.filter(g => typeMap[g]), ...Object.keys(typeMap).filter(k => !GROUP_ORDER.includes(k))];

  typesOrdered.forEach(type => {
    const typeBox = document.createElement("div");
    typeBox.className = "typeBlock";
    const title = document.createElement("h4");
    title.textContent = type;
    typeBox.appendChild(title);

    Object.keys(typeMap[type]).forEach(dish => {
      const dishDiv = document.createElement("div");
      dishDiv.className = "dishRow";
      const safeDish = dish.replace(/"/g,'&quot;');
      dishDiv.innerHTML = `
        <label>
          <input type="checkbox" class="dishCheckbox" data-dish="${safeDish}" checked />
          <strong>${dish}</strong> <span class="small">(${typeMap[type][dish].length} ingredient lines)</span>
        </label>
      `;
      typeBox.appendChild(dishDiv);
    });

    container.appendChild(typeBox);
  });

  document.getElementById("dishesSection").classList.remove("hidden");
  document.getElementById("resultsSection").classList.add("hidden");
}

function calculateAll() {
  const ks1 = parseInt(document.getElementById("ks1Input").value) || 0;
  const ks2 = parseInt(document.getElementById("ks2Input").value) || 0;
  const totalStudents = ks1 + ks2;
  if (totalStudents === 0) { alert("Please enter KS1 and/or KS2 student numbers."); return; }

  const selectedCheckboxes = Array.from(document.querySelectorAll(".dishCheckbox")).filter(c => c.checked);
  if (selectedCheckboxes.length === 0) { alert("Please select at least one dish to include."); return; }
  const selectedDishes = selectedCheckboxes.map(c => c.getAttribute("data-dish"));

  const selectedRows = ingredientData.filter(r => selectedDishes.includes(r.Dish));

  const groupedByDish = {};
  selectedRows.forEach(r => {
    if (!groupedByDish[r.Dish]) groupedByDish[r.Dish] = { type: r["Type of dish"] || "Others", items: [] };
    groupedByDish[r.Dish].items.push(r);
  });

  // Render per-dish grouped tables (separated). Only show columns: Ingredient, Supplier, Code, Measure, Total
  const groupedDiv = document.getElementById("groupedDishes");
  groupedDiv.innerHTML = "";
  const multiplier = totalStudents / 10;

  Object.keys(groupedByDish).sort().forEach(dishName => {
    const block = document.createElement("div");
    block.className = "dishBlock";
    block.innerHTML = `<h4>${groupedByDish[dishName].type} — ${dishName}</h4>`;

    const tbl = document.createElement("table");
    tbl.className = "mini per-dish-table";
    tbl.innerHTML = `<thead><tr>
      <th>Ingredient</th><th>Supplier</th><th>Code</th><th>Measure</th><th>Total</th>
    </tr></thead><tbody></tbody>`;
    const tb = tbl.querySelector("tbody");

    groupedByDish[dishName].items.forEach(item => {
      const base = Number(item["10 Portions"] || 0);
      const totalQty = base * multiplier;
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${item.Ingredient}</td><td>${item.Supplier}</td><td>${item["Code/where to order"]}</td><td>${item["Volume Measure"]}</td><td>${totalQty.toFixed(2)}</td>`;
      tb.appendChild(tr);
    });

    // Download button for this dish
    const downloadBtn = document.createElement("button");
    downloadBtn.textContent = "⬇️ Download CSV (this dish)";
    downloadBtn.addEventListener("click", () => downloadDishCSV(dishName, groupedByDish[dishName], multiplier));
    downloadBtn.className = "smallBtn";

    block.appendChild(tbl);
    block.appendChild(downloadBtn);
    groupedDiv.appendChild(block);
  });

  document.getElementById("resultsTitle").textContent = `Results — ${totalStudents} students (${ks1} KS1 / ${ks2} KS2)`;
  document.getElementById("resultsSection").classList.remove("hidden");
  window.scrollTo({ top: document.getElementById("resultsSection").offsetTop - 20, behavior: "smooth" });

  // Store last per-dish result for full-download
  window._lastPerDish = { groupedByDish, multiplier };
}

function downloadDishCSV(dishName, dishObj, multiplier) {
  const header = ["Ingredient","Supplier","Code","Volume Measure","Total Required"];
  const rows = dishObj.items.map(it => {
    const base = Number(it["10 Portions"] || 0);
    const total = (base * multiplier);
    return [it.Ingredient, it.Supplier, it["Code/where to order"], it["Volume Measure"], total.toFixed(2)];
  });

  // add dish title as first row
  const csvArray = [[`Dish: ${dishName}`], [], header, ...rows];
  const csv = csvArray.map(r => r.map(c => `"${String(c || "").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${dishName.replace(/\s+/g,'_')}_ingredients.csv`; a.click();
  URL.revokeObjectURL(url);
}

function downloadAllPerDishCSV() {
  const data = window._lastPerDish;
  if (!data) { alert("No results to download. Run Calculate first."); return; }
  const { groupedByDish, multiplier } = data;
  const header = ["Dish","Type of dish","Ingredient","Supplier","Code","Volume Measure","Total Required"];
  const rows = [];
  Object.keys(groupedByDish).sort().forEach(dish => {
    groupedByDish[dish].items.forEach(it => {
      const total = Number(it["10 Portions"] || 0) * multiplier;
      rows.push([dish, groupedByDish[dish].type, it.Ingredient, it.Supplier, it["Code/where to order"], it["Volume Measure"], total.toFixed(2)]);
    });
  });

  const csv = [header, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",')).join("\n");
  const blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `Per_Dish_Ingredient_List.csv`; a.click();
  URL.revokeObjectURL(url);
}

/* PWA: install prompt handling */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById("installBtn").style.display = "inline-block";
});

document.addEventListener("DOMContentLoaded", () => {
  loadData();
  document.getElementById("menuSelect").addEventListener("change", populateWeeks);
  document.getElementById("weekSelect").addEventListener("change", populateDays);
  document.getElementById("showDishesBtn").addEventListener("click", showDishesForSelection);
  document.getElementById("calculateBtn").addEventListener("click", calculateAll);
  document.getElementById("downloadAllPerDish").addEventListener("click", downloadAllPerDishCSV);
  document.getElementById("printBtn").addEventListener("click", () => window.print());

  document.getElementById("installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    document.getElementById("installBtn").style.display = "none";
  });

  // register service worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => console.log("Service Worker registered"))
      .catch(err => console.warn("SW register failed:", err));
  }
});
