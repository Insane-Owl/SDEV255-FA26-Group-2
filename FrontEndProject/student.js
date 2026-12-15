document.addEventListener("DOMContentLoaded", async () => {

    const user = requireRole("student");

    if (!user) return;

    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");
    const connectionStatus = document.getElementById("connectionStatus");

    let allCourses = [];
    let registeredCourseIds = new Set();
    let searchTimer;

    function setStatus(message, color = "#111827") {
        connectionStatus.textContent = message;
        connectionStatus.style.color = color;
    }

    function getCourseList(data) {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.courses)) return data.courses;
        if (Array.isArray(data?.schedule)) return data.schedule;
        if (Array.isArray(data?.data)) return data.data;

        return [];
    }

    function getScheduleCourseId(item) {
        if (typeof item === "string") {
            return item;
        }

        if (!item || typeof item !== "object") {
            return null;
        }

        const reference =
            item.course ||
            item.courseId ||
            item.course_id;

        if (typeof reference === "string") {
            return reference;
        }

        if (reference && typeof reference === "object") {
            return courseId(reference);
        }

        return courseId(item);
    }

    async function loadSchedule() {
        try {
            const data = await apiFetch("/users/schedule");
            const schedule = getCourseList(data);

            registeredCourseIds = new Set(
                schedule
                    .map(getScheduleCourseId)
                    .filter(Boolean)
                    .map(String)
            );

            return true;

        } catch (error) {
            console.error("Unable to load student schedule:", error);
            return false;
        }
    }

    async function loadCourses(searchTerm = "") {
        try {
            setStatus("Loading courses from the database...");

            const query = searchTerm
                ? `?search=${encodeURIComponent(searchTerm)}`
                : "";

            const data = await apiFetch(`/courses${query}`);

            allCourses = getCourseList(data);

            renderCourses();

            setStatus(
                `Connected to backend — showing ${allCourses.length} course(s).`,
                "#166534"
            );

        } catch (error) {
            console.error("Unable to load courses:", error);

            setStatus(
                "Unable to load courses: " + error.message,
                "#dc2626"
            );

            courseGrid.replaceChildren();
        }
    }

    function createCourseCard(course) {
        const card = document.createElement("div");
        card.className = "course-card";

        card.innerHTML = courseInfoHTML(course);

        const id = courseId(course);
        const idString = id ? String(id) : null;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn-primary";

        const alreadyRegistered =
            idString && registeredCourseIds.has(idString);

        const alreadyInCart =
            idString && Cart.has(idString);

        if (!idString) {
            button.textContent = "Course unavailable";
            button.disabled = true;

        } else if (alreadyRegistered) {
            button.textContent = "Registered ✓";
            button.classList.add("registered");
            button.disabled = true;

        } else if (alreadyInCart) {
            button.textContent = "Added to Cart ✓";
            button.classList.add("registered");
            button.disabled = true;

        } else {
            button.textContent = "Add to Cart";

            button.addEventListener("click", () => {
                Cart.add(course);

                updateCartBadge();

                toast(
                    `${course.title} added to your cart.`,
                    "success"
                );

                renderCourses();
            });
        }

        card.appendChild(button);

        return card;
    }

    function renderCourses() {
        courseGrid.replaceChildren();

        if (allCourses.length === 0) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = "No courses found.";

            courseGrid.appendChild(empty);
            return;
        }

        allCourses.forEach(course => {
            courseGrid.appendChild(createCourseCard(course));
        });
    }

    searchInput.addEventListener("input", () => {
        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {
            loadCourses(searchInput.value.trim());
        }, 300);
    });

    const scheduleLoaded = await loadSchedule();

    await loadCourses();

    if (!scheduleLoaded) {
        setStatus(
            "Courses loaded, but your registered schedule could not be checked.",
            "#92400e"
        );
    }

});