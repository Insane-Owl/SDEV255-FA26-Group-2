document.addEventListener("DOMContentLoaded", () => {
    // BACKEND CONNECTION

    const API_BASE_URL =
        "https://sdev255-fa26-group-2.onrender.com";

    const token = localStorage.getItem("ivyportal_token");

    // Make sure the student is logged in
    if (!token) {
        window.location.href = "index.html";
        return;
    }

    // Check account role
    let currentUser = null;

    try {
        currentUser = JSON.parse(
            localStorage.getItem("ivyportal_user")
        );
    } catch (error) {
        console.error("Unable to read user information:", error);
    }

    if (
        currentUser &&
        currentUser.role &&
        currentUser.role.toLowerCase() !== "student"
    ) {
        window.location.href = "teacher.html";
        return;
    }


    const courseGrid = document.getElementById("courseGrid");
    const scheduleGrid = document.getElementById("scheduleGrid");

    const searchInput = document.getElementById("searchInput");

    const connectionStatus =
        document.getElementById("connectionStatus");

    const scheduleStatus =
        document.getElementById("scheduleStatus");

    const catalogView = document.getElementById("catalogView");
    const scheduleView = document.getElementById("scheduleView");

    const catalogLink = document.getElementById("catalogLink");
    const scheduleLink = document.getElementById("scheduleLink");
    const logoutLink = document.getElementById("logoutLink");

    let allCourses = [];
    let scheduleCourses = [];

    let searchTimer;

    // Get the MongoDB course ID
    function getCourseId(course) {
        if (!course) return null;

        const id =
            course._id ||
            course.id ||
            course.course_id ||
            course.courseId;

        if (id && typeof id === "object") {
            return id._id || id.id || null;
        }

        return id || null;
    }

    // Get course information
    function getCourseCode(course) {
        return course.course_code || course.code || "Course";
    }

    function getCourseTitle(course) {
        return course.title || "Untitled Course";
    }

    function getCourseDescription(course) {
        return course.description || "No description available.";
    }

    function getCredits(course) {
        if (course.credits === undefined || course.credits === null) {
            return "Credit hours not set";
        }

        return `${course.credits} Credits`;
    }


    async function apiRequest(endpoint, options = {}) {

        const headers = {
            "Accept": "application/json",
            "Authorization": `Bearer ${token}`,
            ...(options.headers || {})
        };

        if (options.body) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(
            API_BASE_URL + endpoint,
            {
                ...options,
                headers
            }
        );

        const responseText = await response.text();

        let data = null;

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                data = { message: responseText };
            }
        }

        if (response.status === 401) {

            localStorage.removeItem("ivyportal_token");
            localStorage.removeItem("ivyportal_user");

            window.location.href = "index.html";

            throw new Error("Your session has expired. Please log in again.");
        }

        if (!response.ok) {
            throw new Error(
                data?.message ||
                data?.error ||
                `Request failed: ${response.status}`
            );
        }

        return data;
    }

    async function loadCourses(searchTerm = "") {

        try {

            const query = searchTerm
                ? `?search=${encodeURIComponent(searchTerm)}`
                : "";

            const data = await apiRequest(
                `/api/courses${query}`
            );

            allCourses = Array.isArray(data)
                ? data
                : Array.isArray(data?.courses)
                    ? data.courses
                    : [];

            connectionStatus.textContent =
                `Connected to backend — showing ${allCourses.length} database course(s).`;

            connectionStatus.style.color = "#111827";

            renderCourses();

        } catch (error) {

            console.error("Unable to load courses:", error);

            connectionStatus.textContent =
                "Unable to load courses: " + error.message;

            connectionStatus.style.color = "#dc2626";

        }
    }


    function createCourseCard(course, isSchedule = false) {

        const card = document.createElement("div");
        card.className = "course-card";

        const information = document.createElement("div");

        const code = document.createElement("div");
        code.className = "course-code";
        code.textContent = getCourseCode(course);

        const title = document.createElement("h2");
        title.className = "course-title";
        title.textContent = getCourseTitle(course);

        const description = document.createElement("p");
        description.className = "course-desc";
        description.textContent = getCourseDescription(course);

        information.append(code, title, description);

        const meta = document.createElement("div");
        meta.className = "course-meta";

        const credits = document.createElement("span");
        credits.className = "badge credits-badge";
        credits.textContent = getCredits(course);

        meta.appendChild(credits);

        card.append(information, meta);

        const button = document.createElement("button");
        button.type = "button";

        const courseId = getCourseId(course);

        if (isSchedule) {

            button.className = "btn-danger";
            button.textContent = "Drop Course";

            button.disabled = !courseId;

            button.addEventListener("click", () => {
                dropCourse(courseId, button);
            });

        } else {

            button.className = "btn-primary register-btn";

            const alreadyRegistered = scheduleCourses.some(
                registered =>
                    String(getCourseId(registered)) === String(courseId)
            );

            if (alreadyRegistered) {

                button.textContent = "Registered ✓";
                button.classList.add("registered");
                button.disabled = true;

            } else {

                button.textContent = "Register for Course";
                button.disabled = !courseId;

                button.addEventListener("click", () => {
                    registerCourse(courseId, button);
                });

            }

        }

        card.appendChild(button);

        return card;
    }


    function renderCourses() {

        courseGrid.innerHTML = "";

        if (allCourses.length === 0) {

            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.textContent = "No courses found.";

            courseGrid.appendChild(empty);
            return;
        }

        allCourses.forEach(course => {

            const card = createCourseCard(course);

            courseGrid.appendChild(card);

        });

    }


    async function registerCourse(courseId, button) {

        if (!courseId) {
            alert("Course ID is missing.");
            return;
        }

        try {

            button.disabled = true;
            button.textContent = "Registering...";

            await apiRequest(
                `/api/users/schedule/${encodeURIComponent(courseId)}`,
                {
                    method: "POST"
                }
            );

            alert("Successfully registered for the course!");

            // Refresh the student's schedule
            await loadSchedule();

            // Update registration buttons
            renderCourses();

        } catch (error) {

            console.error("Registration error:", error);

            alert("Unable to register: " + error.message);

            button.disabled = false;
            button.textContent = "Register for Course";

        }

    }


    function extractScheduleItems(data) {

        if (Array.isArray(data)) {
            return data;
        }

        if (Array.isArray(data?.courses)) {
            return data.courses;
        }

        if (Array.isArray(data?.schedule)) {
            return data.schedule;
        }

        if (Array.isArray(data?.registeredCourses)) {
            return data.registeredCourses;
        }

        if (Array.isArray(data?.schedule?.courses)) {
            return data.schedule.courses;
        }

        return [];
    }

    function normalizeScheduleCourse(item) {

        if (typeof item === "string") {

            return allCourses.find(course =>
                String(getCourseId(course)) === item
            ) || {
                _id: item,
                title: "Course details unavailable",
                course_code: item
            };

        }

        if (!item || typeof item !== "object") {
            return null;
        }

        // Handle populated course objects
        if (item.course && typeof item.course === "object") {
            return item.course;
        }

        if (item.courseId && typeof item.courseId === "object") {
            return item.courseId;
        }

        // Handle schedule entries containing only a course ID
        const referencedId =
            typeof item.course === "string"
                ? item.course
                : item.courseId || item.course_id;

        if (referencedId) {

            const found = allCourses.find(course =>
                String(getCourseId(course)) === String(referencedId)
            );

            if (found) return found;

        }

        return item;
    }

    async function loadSchedule() {

        try {

            scheduleStatus.textContent = "Loading your schedule...";

            const data = await apiRequest(
                "/api/users/schedule"
            );

            scheduleCourses = extractScheduleItems(data)
                .map(normalizeScheduleCourse)
                .filter(Boolean);

            scheduleStatus.textContent =
                `You are currently registered for ${scheduleCourses.length} course(s).`;

            scheduleStatus.style.color = "#111827";

            renderSchedule();

            renderCourses();

        } catch (error) {

            console.error("Unable to load schedule:", error);

            scheduleStatus.textContent =
                "Unable to load schedule: " + error.message;

            scheduleStatus.style.color = "#dc2626";

        }

    }

    function renderSchedule() {

        scheduleGrid.innerHTML = "";

        if (scheduleCourses.length === 0) {

            const empty = document.createElement("div");
            empty.className = "empty-state";

            empty.textContent =
                "You haven't registered for any courses yet.";

            scheduleGrid.appendChild(empty);

            return;
        }

        scheduleCourses.forEach(course => {

            const card = createCourseCard(course, true);

            scheduleGrid.appendChild(card);

        });

    }

    async function dropCourse(courseId, button) {

        if (!courseId) {
            alert("Course ID is missing.");
            return;
        }

        if (!confirm("Are you sure you want to drop this course?")) {
            return;
        }

        try {

            button.disabled = true;
            button.textContent = "Dropping...";

            await apiRequest(
                `/api/users/schedule/${encodeURIComponent(courseId)}`,
                {
                    method: "DELETE"
                }
            );

            alert("Course successfully dropped!");

            await loadSchedule();

            renderCourses();

        } catch (error) {

            console.error("Drop course error:", error);

            alert("Unable to drop course: " + error.message);

            button.disabled = false;
            button.textContent = "Drop Course";

        }

    }


    searchInput.addEventListener("input", () => {

        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {

            loadCourses(searchInput.value.trim());

        }, 300);

    });


    function showCurrentView(refreshSchedule = true) {

        const showingSchedule =
            window.location.hash === "#schedule";

        catalogView.hidden = showingSchedule;
        scheduleView.hidden = !showingSchedule;

        catalogLink.classList.toggle(
            "active",
            !showingSchedule
        );

        scheduleLink.classList.toggle(
            "active",
            showingSchedule
        );

        if (showingSchedule && refreshSchedule) {
            loadSchedule();
        }

    }

    window.addEventListener("hashchange", () => {
        showCurrentView();
    });

    logoutLink.addEventListener("click", () => {

        localStorage.removeItem("ivyportal_token");
        localStorage.removeItem("ivyportal_user");

    });


    async function initializePortal() {

        await loadCourses();

        await loadSchedule();

        showCurrentView(false);

    }

    initializePortal();

});