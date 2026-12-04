const geographySelect = document.querySelector("#geography");
const populationSelect = document.querySelector("#population");
const chartContainer = document.querySelector("#chart");
const statusMessage = document.querySelector("#status");

const colors = {
  homeowners: "rgb(178, 184, 190)",
  renters: "#F68A33"
};

async function main() {
  // Read the CSV and give its columns shorter names.
  const loadedData = await d3.csv("Housing_Tenure_by_Ancestry.csv", row => ({
    geography: row.Geography.trim(),
    population: row.Population.trim(),
    rank: Number(row.RANK),
    ancestry: row.Ancestry.trim(),
    homeowners: Number(row["Percent Home Owners"]),
    renters: Number(row["Percent Renters"])
  }));

  // Only draw rows with both percentages available.
  const data = loadedData.filter(d =>
    d.geography !=="" &&
    d.population != "" &&
    d.ancestry !=="" && 
    d.homeowners !== null &&
    d.renters !== null

  );

  console.log("Rows loaded:", loadedData.length);
  console.log("Rows available to chart:", data.length);

  // Add choices to a dropdown.
  function fillDropdown(select, values) {
    select.replaceChildren();

    for (const value of values) {
      select.add(new Option(value, value));
    }
  }

  // Set removes repeated geography names.
  const geographies = [...new Set(data.map(d => d.geography))]
    .sort((a, b) => {
      if (a === b) return 0;
      if (a === "Bay Area") return 1;
      if (b === "Bay Area") return -1;
      return a.localeCompare(b);
    });

  fillDropdown(geographySelect, geographies);

  // Show population groups available in the selected geography.
  function updatePopulations() {
    const previousSelection = populationSelect.value;

    const populations = [...new Set(
      data
        .filter(d => d.geography === geographySelect.value)
        .map(d => d.population)
    )].sort();

    fillDropdown(populationSelect, populations);

    // Keep the current population choice when it is still available.
    if (populations.includes(previousSelection)) {
      populationSelect.value = previousSelection;
    }
  }

function updateChart() {
const filteredData = data
    .filter(d =>
    d.geography === geographySelect.value &&
    d.population === populationSelect.value
    )
    .sort((a, b) => a.rank - b.rank);

drawChart(filteredData);
}

geographySelect.addEventListener("change", () => {
updatePopulations();
updateChart();
});

populationSelect.addEventListener("change", updateChart);

window.addEventListener("resize", updateChart);

updatePopulations();
updateChart();
}

main().catch(error => {
status.textContent =
"The chart could not load. Check Housing_Tenure_by_Ancestry.csv and the browser console.";
console.error(error);

});

function drawChart(data) {
// Remove the previous chart before drawing the new selection.
d3.select(chartContainer).selectAll("*").remove();

status.textContent = data.length
    ? `${geographySelect.value} · ${populationSelect.value}`
    : "No data available for this selection.";

if (!data.length) return;

const margin = { top: 12, right: 30, bottom: 65, left: 225 };

// Fit the container, with horizontal scrolling on very narrow screens.
const width = Math.max(600, chartContainer.clientWidth);
const height = margin.top + data.length * 56 + margin.bottom;

const svg = d3.select(chartContainer)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("role", "img")
    .attr(
    "aria-label",
    `Housing Tenure by Ancestry, 2024: ${status.textContent}`
    );

// Convert a percentage value into a horizontal pixel position.
const x = d3.scaleLinear()
    .domain([0, 1])
    .range([margin.left, width - margin.right]);

// Give each ancestry group a vertical slot.
const y = d3.scaleBand()
    .domain(data.map(d => d.ancestry))
    .range([margin.top, height - margin.bottom])
    .padding(0.25);

// Horizontal percentage axis.
const xAxis = svg.append("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(
    d3.axisBottom(x)
        .tickValues(d3.range(0, 1.01, 0.1))
        .tickFormat(d3.format(".0%"))
        .tickSize(0)
        .tickPadding(12)
    );

  // Style and angle the percent labels.
  xAxis.selectAll("text")
      .style("font-family", "inherit")
      .style("font-size", '0.875rem')
      .style("fill", "#000000")
      .attr("text-anchor", "end")
      .attr("transform", "rotate(-45)");

  // Style the horizontal baseline.
  xAxis.select(".domain")
      .attr("stroke", "#DDDDDD");



// Ancestry labels.
svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y).tickSize(0))
    .call(g => g.select(".domain").remove())
    .selectAll("text")
    .style("font-size", "1rem");

const percent = d3.format(".0%");

// Build one group for each ancestry row.
const rows = svg.selectAll(".bar-row")
    .data(data)
    .join("g")
    .attr("class", "bar-row");

// Homeowners: starts at zero.
rows.append("rect")
    .attr("x", x(0))
    .attr("y", d => y(d.ancestry))
    .attr("width", d => x(d.homeowners) - x(0))
    .attr("height", y.bandwidth())
    .attr("fill", colors.homeowners)
    .on("pointerenter", (event, d) => {
      showTooltip(event, d, "Homeowners", d.homeowners);
    })
    .on("pointermove", moveTooltip)
    .on("pointerleave pointercancel", hideTooltip);

// Renters: starts where the homeowners segment ends.
rows.append("rect")
    .attr("x", d => x(d.homeowners))
    .attr("y", d => y(d.ancestry))
    .attr("width", d => x(d.homeowners + d.renters) - x(d.homeowners)
    )
    .attr("height", y.bandwidth())
    .attr("fill", colors.renters)
    .on("pointerenter", (event, d) => {
      showTooltip(event, d, "Renters", d.renters);
    })
    .on("pointermove", moveTooltip)
    .on("pointerleave pointercancel", hideTooltip);

// Homeowner labels.
rows.append("text")
    .attr("x", d => (x(0) + x(d.homeowners)) / 2)
    .attr("y", d => y(d.ancestry) + y.bandwidth() / 2)
    .attr("text-anchor", "middle")
    .attr("dominant-baseline", "middle")
    .style("font-size", "1rem")
    .style("font-weight", "600")
    .style("fill", "#000000")
    .style("pointer-events", "none")
    .text(d => percent(d.homeowners));


// Renter labels.
rows.append("text")
    .attr("x", d => (x(d.homeowners) + x(d.homeowners + d.renters)) / 2)
    .attr("y", d => y(d.ancestry) + y.bandwidth() / 2)
    .attr("text-anchor", "middle")
    .attr("dominant-baseline", "middle")
    .style("font-size", "1rem")
    .style("font-weight", "600")
    .style("fill", "#000000")
    .style("pointer-events", "none")
    .text(d => percent(d.renters));
}

const tip = d3.select("#tooltip");
tip.property("hidden", true);

  function moveTooltip(event) {
    if (tip.empty()) return;

    const bounds = tip.node().getBoundingClientRect();

    tip
      .style("left", `${Math.max(
        12,
        Math.min(
          event.clientX + 14,
          window.innerWidth - bounds.width - 12
        )
      )}px`)
      .style("top", `${Math.max(
        12,
        Math.min(
          event.clientY + 14,
          window.innerHeight - bounds.height - 12
        )
      )}px`);
  }

function showTooltip(event, d, category, value) {
  const percent = d3.format(".0%");
  
  tip
    .text(
      `${d.ancestry}\n` +
      `${geographySelect.value} · ${populationSelect.value}\n` +
      `${category}: ${percent(value)}`
    )
    .property("hidden", false);

  moveTooltip(event);
}

function hideTooltip() {
  tip.property("hidden", true);
}

  // Styled mouseovers, using your existing tooltip element.
