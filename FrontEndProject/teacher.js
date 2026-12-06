document.addEventListener("DOMContentLoaded", () => {
    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");
    const addCourseBtn = document.getElementById("addCourseBtn");

    const storageKey = "ivyportal_teacher_courses";
    const cards = new Map();
    const courses = new Map();

    // Read the courses already in teacher.html
    const originalCards = [...courseGrid.querySelectorAll(".course-card")];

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

    // Save course changes in this browser
    function saveCourses() {
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify([...courses.values()])
            );
        } catch (error) {
            alert("Could not save your course changes.");
            console.error(error);
        }
    }

    // Update the information shown on a card
    function updateCard(card, course) {
        card.querySelector(".course-code").textContent = course.code;
        card.querySelector(".course-title").textContent = course.title;
        card.querySelector(".course-desc").textContent = course.description;
    }

    // Ask for course information
    function getCourseInformation(existing = {}) {
        const code = prompt("Enter course code:", existing.code || "");
        if (code === null) return null;

        const title = prompt("Enter course title:", existing.title || "");
        if (title === null) return null;

        const description = prompt(
            "Enter course description:",
            existing.description || ""
        );
        if (description === null) return null;

        if (!code.trim() || !title.trim() || !description.trim()) {
            alert("All course fields are required.");
            return null;
        }

        return {
            code: code.trim(),
            title: title.trim(),
            description: description.trim()
        };
    }

    // Add the management dropdown to a card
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

        // Edit the selected course
        menu.querySelector(".edit-course").addEventListener("click", () => {
            const current = courses.get(id);
            const updated = getCourseInformation(current);

            if (!updated) return;

            const course = { ...current, ...updated };
            courses.set(id, course);
            updateCard(card, course);

            menu.open = false;
            saveCourses();
            filterCourses();
        });

        // Remove the selected course
        menu.querySelector(".remove-course").addEventListener("click", () => {
            const course = courses.get(id);

            if (confirm(`Remove "${course.title}"?`)) {
                courses.delete(id);
                cards.delete(id);
                card.remove();
                saveCourses();
            }
        });

        const enrollment = card.querySelector(".teacher-action-group");

        if (enrollment) {
            card.insertBefore(menu, enrollment);
        } else {
            card.appendChild(menu);
        }
    }

    // Create a card for a newly added course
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
                <input type="text" placeholder="Student ID or Email">
                <button type="button" class="btn-primary enroll-btn">
                    Enroll Student
                </button>
            </div>
        `;

        updateCard(card, course);

        // Keep enrollment feedback for newly created cards
        card.querySelector(".enroll-btn").addEventListener("click", () => {
            const input = card.querySelector(".teacher-action-group input");

            if (!input.value.trim()) {
                alert("Please enter a student ID or email first.");
                return;
            }

            alert(`Enrolled "${input.value}" into the course!`);
            input.value = "";
        });

        courseGrid.appendChild(card);
        return card;
    }

    // Restore previously saved changes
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
        console.error("Unable to load saved courses:", error);
    }

    // Keep existing cards, restore edits and new cards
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
            const card = createCard(course);
            cards.set(id, card);
            addManageMenu(card, id);
        }
    });

    // Create a new course
    addCourseBtn.addEventListener("click", () => {
        const information = getCourseInformation();

        if (!information) return;

        const id = "new-" + Date.now() + "-" +
            Math.random().toString(36).slice(2);

        const course = { id, ...information };
        courses.set(id, course);

        const card = createCard(course);
        cards.set(id, card);
        addManageMenu(card, id);

        saveCourses();
        filterCourses();
    });

    // Search both original and newly created courses
    function filterCourses() {
        const term = searchInput.value.toLowerCase();

        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            card.style.display = text.includes(term) ? "flex" : "none";
        });
    }

    searchInput.addEventListener("input", filterCourses);
    filterCourses();
});