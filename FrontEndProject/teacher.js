document.addEventListener("DOMContentLoaded", () => {
    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");
    const addCourseBtn = document.getElementById("addCourseBtn");

    const storageKey = "ivyportal_teacher_courses";
    const API_URL = "https://sdev255-fa26-group-2.onrender.com/api/courses";
    const cards = new Map();
    const courses = new Map();
    let backendConnected = false;

    // Display backend connection status
    const connectionStatus = document.createElement("p");
    connectionStatus.id = "teacherConnectionStatus";
    connectionStatus.style.margin = "0 0 12px";
    connectionStatus.style.fontSize = "0.9rem";
    courseGrid.before(connectionStatus);

    function setStatus(message) {
        connectionStatus.textContent = message;
    }

    // Convert frontend fields to backend fields
    function toBackendCourse(course) {
        return {
            course_code: course.code,
            title: course.title,
            description: course.description
        };
    }

    // Convert backend fields to frontend fields
    function fromBackendCourse(course) {
        return {
            id: String(course._id),
            code: course.course_code || "",
            title: course.title || "",
            description: course.description || ""
        };
    }

    // Send GET, POST, PUT, or DELETE requests
    async function backendRequest(path = "", options = {}) {
        const response = await fetch(API_URL + path, {
            ...options,
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            const details = await response.text();
            throw new Error(
                `API error ${response.status}: ${details}`
            );
        }

        // PUT and DELETE return HTTP 204
        if (response.status === 204) return null;

        return response.json();
    }

    // Read the existing HTML course cards
    const originalCards = [
        ...courseGrid.querySelectorAll(".course-card")
    ];

    originalCards.forEach((card, index) => {
        const id = "original-" + index;

        cards.set(id, card);
        courses.set(id, {
            id,
            code: card.querySelector(".course-code").textContent.trim(),
            title: card.querySelector(".course-title").textContent.trim(),
            description: card.querySelector(".course-desc").textContent.trim()
        });
    });

    // Local storage is used only in demo mode
    function saveCourses() {
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify([...courses.values()])
            );
        } catch (error) {
            alert("Could not save your course changes in this browser.");
            console.error(error);
        }
    }

    // Update information displayed on a card
    function updateCard(card, course) {
        card.querySelector(".course-code").textContent = course.code;
        card.querySelector(".course-title").textContent = course.title;
        card.querySelector(".course-desc").textContent =
            course.description;
    }

    // Ask the teacher for course information
    function getCourseInformation(existing = {}) {
        const code = prompt(
            "Enter course code:",
            existing.code || ""
        );
        if (code === null) return null;

        const title = prompt(
            "Enter course title:",
            existing.title || ""
        );
        if (title === null) return null;

        const description = prompt(
            "Enter course description:",
            existing.description || ""
        );
        if (description === null) return null;

        if (
            !code.trim() ||
            !title.trim() ||
            !description.trim()
        ) {
            alert("All course fields are required.");
            return null;
        }

        return {
            code: code.trim(),
            title: title.trim(),
            description: description.trim()
        };
    }

    // Add Edit and Remove buttons to a card
    function addManageMenu(card, id) {
        const menu = document.createElement("details");
        menu.className = "course-menu";

        menu.innerHTML = `
            <summary>Manage Course ▾</summary>
            <div class="course-menu-items">
                <button type="button" class="edit-course">
                    Edit Course
                </button>
                <button type="button" class="remove-course">
                    Remove Course
                </button>
            </div>
        `;

        const editButton = menu.querySelector(".edit-course");
        const removeButton = menu.querySelector(".remove-course");

        // Edit Course using PUT
        editButton.addEventListener("click", async () => {
            const current = courses.get(id);
            if (!current) return;

            const updated = getCourseInformation(current);
            if (!updated) return;

            editButton.disabled = true;

            try {
                if (backendConnected) {
                    await backendRequest(
                        "/" + encodeURIComponent(id),
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify(
                                toBackendCourse(updated)
                            )
                        }
                    );
                }

                const course = { ...current, ...updated };
                courses.set(id, course);
                updateCard(card, course);

                if (!backendConnected) saveCourses();

                menu.open = false;
                filterCourses();
            } catch (error) {
                console.error("Unable to edit course:", error);
                alert(
                    "Could not update the course on the backend. " +
                    "No changes were made."
                );
            } finally {
                editButton.disabled = false;
            }
        });

        // Remove Course using DELETE
        removeButton.addEventListener("click", async () => {
            const course = courses.get(id);

            if (!course) return;

            if (!confirm(`Remove "${course.title}"?`)) {
                return;
            }

            removeButton.disabled = true;

            try {
                if (backendConnected) {
                    await backendRequest(
                        "/" + encodeURIComponent(id),
                        { method: "DELETE" }
                    );
                }

                courses.delete(id);
                cards.delete(id);
                card.remove();

                if (!backendConnected) saveCourses();
            } catch (error) {
                console.error("Unable to remove course:", error);
                alert(
                    "Could not remove the course from the backend. " +
                    "It is still shown here."
                );
            } finally {
                removeButton.disabled = false;
            }
        });

        const enrollment = card.querySelector(
            ".teacher-action-group"
        );

        if (enrollment) {
            card.insertBefore(menu, enrollment);
        } else {
            card.appendChild(menu);
        }
    }

    // Create a new course card
    function createCard(course) {
        const card = document.createElement("div");
        card.className = "course-card";

        card.innerHTML = `
            <div>
                <div class="course-code"></div>
                <h2 class="course-title"></h2>
                <p class="course-desc"></p>
            </div>
            <div class="teacher-action-group">
                <input
                    type="text"
                    placeholder="Student ID or Email"
                >
                <button
                    type="button"
                    class="btn-primary enroll-btn"
                >
                    Enroll Student
                </button>
            </div>
        `;

        updateCard(card, course);

        // Keep existing enrollment demo functionality
        card.querySelector(".enroll-btn").addEventListener(
            "click",
            () => {
                const input = card.querySelector(
                    ".teacher-action-group input"
                );

                if (!input.value.trim()) {
                    alert(
                        "Please enter a student ID or email first."
                    );
                    return;
                }

                alert(
                    `Enrolled "${input.value}" into the course!`
                );
                input.value = "";
            }
        );

        courseGrid.appendChild(card);
        return card;
    }

    // Add the course to the page and management system
    function addCourseToPage(course) {
        courses.set(course.id, course);

        const card = createCard(course);
        cards.set(course.id, card);
        addManageMenu(card, course.id);
    }

    // Filter course cards with the search bar
    function filterCourses() {
        const term = searchInput.value.toLowerCase();

        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            card.style.display = text.includes(term)
                ? "flex"
                : "none";
        });
    }

    // Restore saved courses for offline demo mode
    try {
        const saved = localStorage.getItem(storageKey);

        if (saved !== null) {
            const storedCourses = JSON.parse(saved);

            if (Array.isArray(storedCourses)) {
                courses.clear();

                storedCourses.forEach(course => {
                    courses.set(course.id, course);
                });
            }
        }
    } catch (error) {
        console.error(
            "Unable to load saved browser courses:",
            error
        );
    }

    // Restore original or locally saved course cards
    originalCards.forEach((card, index) => {
        const id = "original-" + index;

        if (!courses.has(id)) {
            card.remove();
            cards.delete(id);
        } else {
            updateCard(card, courses.get(id));
            addManageMenu(card, id);
        }
    });

    courses.forEach((course, id) => {
        if (!cards.has(id)) {
            addCourseToPage(course);
        }
    });

    // Create Course using POST
    addCourseBtn.addEventListener("click", async () => {
        const information = getCourseInformation();
        if (!information) return;

        addCourseBtn.disabled = true;

        try {
            let course;

            if (backendConnected) {
                const saved = await backendRequest("", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(
                        toBackendCourse(information)
                    )
                });

                if (!saved || !saved._id) {
                    throw new Error(
                        "Backend did not return a course ID."
                    );
                }

                course = fromBackendCourse(saved);
            } else {
                const id =
                    "new-" +
                    Date.now() +
                    "-" +
                    Math.random().toString(36).slice(2);

                course = { id, ...information };
            }

            addCourseToPage(course);

            if (!backendConnected) saveCourses();

            filterCourses();
        } catch (error) {
            console.error("Unable to create course:", error);
            alert(
                "Could not create the course on the backend. " +
                "Check the connection and try refreshing."
            );
        } finally {
            addCourseBtn.disabled = false;
        }
    });

    searchInput.addEventListener("input", filterCourses);
    filterCourses();

    // Load courses from MongoDB when available
    async function initializeBackend() {
        setStatus("Checking backend connection...");
        addCourseBtn.disabled = true;

        try {
            const backendCourses = await backendRequest();

            if (!Array.isArray(backendCourses)) {
                throw new Error(
                    "The courses API did not return an array."
                );
            }

            if (
                backendCourses.some(course => !course._id)
            ) {
                throw new Error(
                    "A backend course was missing its MongoDB ID."
                );
            }

            // Replace demo courses with backend courses
            courseGrid.replaceChildren();
            cards.clear();
            courses.clear();
            backendConnected = true;

            backendCourses.forEach(rawCourse => {
                const course = fromBackendCourse(rawCourse);
                addCourseToPage(course);
            });

            setStatus(
                "Connected to backend — changes are saved " +
                "to the database."
            );

            filterCourses();
        } catch (error) {
            console.error("Backend connection error:", error);

            backendConnected = false;

            setStatus(
                "Backend unavailable — local demo mode. " +
                "Changes save only in this browser and " +
                "do not sync to the database."
            );
        } finally {
            addCourseBtn.disabled = false;
        }
    }

    initializeBackend();
});